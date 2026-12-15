-- Fase 2: editor en el móvil, subtítulos y medición del vídeo en el servidor.
--
-- Cambio de seguridad: el navegador ya NO puede crear versiones ni informes de control de calidad.
-- Solo el servidor los registra (función register_asset_version, exclusiva de service_role) después de
-- descargar el archivo, calcular su SHA-256 y medir duración, dimensiones y códecs por sí mismo.

-- -----------------------------------------------------------------------------
-- Nuevas columnas de asset_versions
-- -----------------------------------------------------------------------------
alter table public.asset_versions
  add column parent_version_id uuid references public.asset_versions (id),
  add column edit_recipe       jsonb check (edit_recipe is null
                                 or (jsonb_typeof(edit_recipe) = 'object' and pg_column_size(edit_recipe) <= 65536)),
  add column video_codec       text check (char_length(video_codec) <= 40),
  add column audio_codec       text check (char_length(audio_codec) <= 40),
  add column metadata_source   text not null default 'client' check (metadata_source in ('client', 'server'));

comment on column public.asset_versions.edit_recipe is
  'Ajustes de edición usados para producir esta versión (recorte, encuadre, estilo de subtítulos). Auditoría.';
comment on column public.asset_versions.metadata_source is
  'client = medido por el navegador (fase 1); server = medido por el servidor sobre el archivo almacenado.';

-- -----------------------------------------------------------------------------
-- El cliente deja de insertar versiones e informes de QC directamente.
-- -----------------------------------------------------------------------------
drop policy "asset_versions: crear lo propio" on public.asset_versions;
drop policy "qc_reports: crear lo propio" on public.qc_reports;
revoke insert on public.asset_versions, public.qc_reports from authenticated;

-- -----------------------------------------------------------------------------
-- Subtítulos (inmutables, uno por versión)
-- -----------------------------------------------------------------------------
create table public.captions (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references auth.users (id) on delete cascade,
  asset_version_id uuid not null unique references public.asset_versions (id) on delete cascade,
  language         text not null default 'es' check (language ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  source           text not null check (source in ('whisper', 'manual')),
  edited           boolean not null default false,
  segments         jsonb not null check (jsonb_typeof(segments) = 'array'
                     and jsonb_array_length(segments) <= 2000
                     and pg_column_size(segments) <= 262144),
  created_at       timestamptz not null default now()
);

alter table public.captions enable row level security;
create policy "captions: ver lo propio" on public.captions
  for select to authenticated using (owner_id = (select auth.uid()));
revoke insert, update, delete on public.captions from authenticated, anon;

create trigger captions_immutable before update on public.captions
  for each row execute function private.forbid_mutation();

-- -----------------------------------------------------------------------------
-- Registro de versiones (solo servidor)
-- -----------------------------------------------------------------------------
create function public.register_asset_version(
  p_actor            uuid,
  p_content_item_id  uuid,
  p_storage_path     text,
  p_sha256           text,
  p_mime_type        text,
  p_size_bytes       bigint,
  p_duration_s       numeric,
  p_width            integer,
  p_height           integer,
  p_video_codec      text,
  p_audio_codec      text,
  p_source           text,
  p_parent_version_id uuid,
  p_edit_recipe      jsonb,
  p_qc_checks        jsonb,
  p_qc_passed        boolean,
  p_qc_notes         text,
  p_caption          jsonb default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_item    public.content_items;
  v_parent  public.asset_versions;
  v_version public.asset_versions;
begin
  select * into v_item from public.content_items where id = p_content_item_id for update;
  if v_item.id is null or v_item.owner_id <> p_actor then
    raise exception 'La pieza de contenido no pertenece al usuario' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_actor and role in ('owner', 'admin', 'editor')) then
    raise exception 'El usuario no tiene permiso de edición' using errcode = '42501';
  end if;
  if p_storage_path not like p_actor::text || '/' || p_content_item_id::text || '/%'
     or position('..' in p_storage_path) > 0 then
    raise exception 'Ruta de archivo no válida' using errcode = '23514';
  end if;
  if p_parent_version_id is not null then
    select * into v_parent from public.asset_versions where id = p_parent_version_id;
    if v_parent.id is null or v_parent.content_item_id <> p_content_item_id then
      raise exception 'La versión de origen no pertenece a esta pieza' using errcode = '23514';
    end if;
  end if;

  insert into public.asset_versions (
    owner_id, content_item_id, storage_path, sha256, mime_type, size_bytes, duration_s, width, height,
    video_codec, audio_codec, source, parent_version_id, edit_recipe, metadata_source)
  values (
    p_actor, p_content_item_id, p_storage_path, p_sha256, p_mime_type, p_size_bytes, p_duration_s, p_width, p_height,
    p_video_codec, p_audio_codec, p_source, p_parent_version_id, p_edit_recipe, 'server')
  returning * into v_version;

  insert into public.qc_reports (owner_id, asset_version_id, checks, passed, notes)
  values (p_actor, v_version.id, p_qc_checks, p_qc_passed, p_qc_notes);

  if p_caption is not null then
    insert into public.captions (owner_id, asset_version_id, language, source, edited, segments)
    values (p_actor, v_version.id,
            coalesce(p_caption ->> 'language', 'es'),
            p_caption ->> 'source',
            coalesce((p_caption ->> 'edited')::boolean, false),
            p_caption -> 'segments');
  end if;

  if v_item.status = 'editing' then
    update public.content_items set status = 'qc' where id = p_content_item_id;
  end if;

  insert into public.audit_log (owner_id, actor_id, action, entity, entity_id, after)
  values (p_actor, p_actor, 'register_version', 'asset_versions', v_version.id::text,
          jsonb_build_object('version', v_version.version, 'sha256', v_version.sha256, 'source', v_version.source,
                             'parent_version_id', v_version.parent_version_id, 'qc_passed', p_qc_passed,
                             'has_captions', p_caption is not null));

  return jsonb_build_object('id', v_version.id, 'version', v_version.version);
end;
$$;

revoke all on function public.register_asset_version from public, anon, authenticated;
grant execute on function public.register_asset_version to service_role;
