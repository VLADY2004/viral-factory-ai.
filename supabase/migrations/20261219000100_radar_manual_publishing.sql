-- Fase 4: radar de tendencias + kit para publicar a mano.
--
-- La app NUNCA publica en este modo: genera el vídeo y los textos aprobados, y la persona los sube
-- desde la app oficial de cada red. Después registra «Ya lo publiqué» con el enlace: eso consume la
-- aprobación (una sola vez) y queda auditado. Las reglas de siempre siguen vigentes: aprobación
-- explícita ligada a la huella exacta (archivo, textos, plataforma, cuenta, privacidad y fecha),
-- invalidación si algo cambia y bloqueo de duplicados.

-- -----------------------------------------------------------------------------
-- Cuentas «manuales»: la persona publica desde la app oficial; no hay tokens ni contraseñas.
-- -----------------------------------------------------------------------------
alter table public.social_accounts drop constraint social_accounts_status_check;
alter table public.social_accounts add constraint social_accounts_status_check
  check (status in ('mock', 'connected', 'expired', 'revoked', 'manual'));
comment on column public.social_accounts.status is
  'manual: la persona publica a mano desde la app oficial; el publicador automático nunca la usa.';

-- -----------------------------------------------------------------------------
-- Comentario para fijar: también es texto público, así que forma parte de la huella.
-- -----------------------------------------------------------------------------
alter table public.publication_targets
  add column pinned_comment text not null default '' check (char_length(pinned_comment) <= 500);

-- Huella con comentario. Sin comentario da EXACTAMENTE la huella v1, así que las aprobaciones
-- existentes siguen siendo válidas; con comentario, cualquier cambio en él invalida la aprobación.
create function public.publication_fingerprint(
  p_sha256 text, p_platform public.platform, p_social_account_id uuid,
  p_title text, p_caption text, p_tags text[], p_privacy public.privacy, p_scheduled_at timestamptz,
  p_pinned_comment text
) returns text
language sql stable set search_path = '' as $$
  select case
    when public.normalize_publication_text(p_pinned_comment) = '' then
      public.publication_fingerprint(p_sha256, p_platform, p_social_account_id,
        p_title, p_caption, p_tags, p_privacy, p_scheduled_at)
    else encode(extensions.digest(convert_to(jsonb_build_array(
      'vfa-fp-v2',
      public.publication_fingerprint(p_sha256, p_platform, p_social_account_id,
        p_title, p_caption, p_tags, p_privacy, p_scheduled_at),
      public.normalize_publication_text(p_pinned_comment)
    )::text, 'UTF8'), 'sha256'), 'hex')
  end;
$$;

create or replace function private.prepare_publication_target() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_sha        text;
  v_item       uuid;
  v_acc_owner  uuid;
  v_acc_plat   public.platform;
  v_new_fp     text;
begin
  select sha256, content_item_id into v_sha, v_item
  from public.asset_versions where id = new.asset_version_id and owner_id = new.owner_id;
  if v_sha is null then
    raise exception 'Versión de archivo no encontrada' using errcode = '23503';
  end if;
  if v_item <> new.content_item_id then
    raise exception 'La versión de archivo no pertenece a esta pieza de contenido' using errcode = '23514';
  end if;

  select owner_id, platform into v_acc_owner, v_acc_plat
  from public.social_accounts where id = new.social_account_id;
  if v_acc_owner is distinct from new.owner_id or v_acc_plat is distinct from new.platform then
    raise exception 'La cuenta social no corresponde al usuario o a la plataforma' using errcode = '23514';
  end if;

  v_new_fp := public.publication_fingerprint(v_sha, new.platform, new.social_account_id,
    new.title, new.caption, new.tags, new.privacy, new.scheduled_at, new.pinned_comment);

  if tg_op = 'INSERT' then
    if not private.is_system() and new.status not in ('draft', 'awaiting_approval') then
      raise exception 'Un destino nuevo solo puede crearse como borrador o pendiente de aprobación'
        using errcode = '42501';
    end if;
    new.fingerprint := v_new_fp;
    return new;
  end if;

  -- UPDATE
  if new.owner_id <> old.owner_id or new.content_item_id <> old.content_item_id then
    raise exception 'No se puede cambiar el propietario ni la pieza de un destino' using errcode = '42501';
  end if;

  if v_new_fp <> old.fingerprint then
    if old.status in ('publishing', 'published') then
      raise exception 'No se puede modificar un destino que se está publicando o ya está publicado'
        using errcode = '42501';
    end if;
    -- Cualquier cambio en datos aprobados exige una aprobación nueva.
    if old.status in ('approved', 'awaiting_approval') then
      new.status := 'awaiting_approval';
    end if;
  end if;
  new.fingerprint := v_new_fp;

  -- El cliente solo puede mover el destino entre borrador, pendiente y cancelado.
  if new.status is distinct from old.status and not private.is_system()
     and new.status not in ('draft', 'awaiting_approval', 'cancelled') then
    raise exception 'El estado "%" solo lo asigna el sistema', new.status using errcode = '42501';
  end if;
  if new.status is distinct from old.status and old.status in ('publishing', 'published') and not private.is_system() then
    raise exception 'Un destino publicado o en publicación no puede cambiar de estado' using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.start_publication(p_target_id uuid, p_worker text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t      public.publication_targets;
  a      public.approvals;
  v      public.asset_versions;
  acc    public.social_accounts;
  v_fp   text;
  p      public.publications;
begin
  select * into t from public.publication_targets where id = p_target_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if t.status <> 'approved' then
    return jsonb_build_object('ok', false, 'reason', 'not_approved', 'status', t.status);
  end if;

  select * into a from public.approvals
  where publication_target_id = t.id and status = 'granted' for update;
  if not found then
    update public.publication_targets set status = 'awaiting_approval' where id = t.id;
    return jsonb_build_object('ok', false, 'reason', 'no_valid_approval');
  end if;

  if a.expires_at <= now() then
    update public.approvals set status = 'expired' where id = a.id;
    update public.publication_targets set status = 'awaiting_approval' where id = t.id;
    perform private.write_audit(t.owner_id, 'approval.expired', 'approvals', a.id::text);
    return jsonb_build_object('ok', false, 'reason', 'approval_expired');
  end if;

  select * into v from public.asset_versions where id = t.asset_version_id;
  v_fp := public.publication_fingerprint(v.sha256, t.platform, t.social_account_id,
            t.title, t.caption, t.tags, t.privacy, t.scheduled_at, t.pinned_comment);
  if v_fp <> a.fingerprint or v_fp <> t.fingerprint then
    update public.approvals set status = 'revoked', revoked_reason = 'La huella no coincide al publicar'
     where id = a.id;
    update public.publication_targets set status = 'awaiting_approval' where id = t.id;
    perform private.write_audit(t.owner_id, 'publication.blocked_fingerprint', 'publication_targets', t.id::text);
    return jsonb_build_object('ok', false, 'reason', 'fingerprint_mismatch');
  end if;

  if t.scheduled_at is not null and t.scheduled_at > now() + interval '1 minute' then
    return jsonb_build_object('ok', false, 'reason', 'too_early', 'scheduled_at', t.scheduled_at);
  end if;

  select * into acc from public.social_accounts where id = t.social_account_id;
  if acc.status not in ('mock', 'connected') then
    return jsonb_build_object('ok', false, 'reason', 'account_unavailable', 'account_status', acc.status);
  end if;
  if v.storage_deleted_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'file_deleted');
  end if;

  begin
    update public.approvals set status = 'consumed', consumed_at = now() where id = a.id;
    insert into public.publications (owner_id, publication_target_id, approval_id, asset_version_id,
                                     platform, social_account_id, idempotency_key, worker)
    values (t.owner_id, t.id, a.id, v.id, t.platform, t.social_account_id, 'pub:' || a.id::text, p_worker)
    returning * into p;
  exception when unique_violation then
    perform private.write_audit(t.owner_id, 'publication.blocked_duplicate', 'publication_targets', t.id::text);
    return jsonb_build_object('ok', false, 'reason', 'duplicate');
  end;

  update public.publication_targets set status = 'publishing', last_error = null where id = t.id;
  perform private.write_audit(t.owner_id, 'publication.started', 'publications', p.id::text, null,
    jsonb_build_object('approval_id', a.id, 'fingerprint', a.fingerprint));

  return jsonb_build_object(
    'ok', true,
    'publication_id', p.id,
    'idempotency_key', p.idempotency_key,
    'owner_id', t.owner_id,
    'platform', t.platform,
    'social_account_id', t.social_account_id,
    'account_status', acc.status,
    'storage_path', v.storage_path,
    'sha256', v.sha256,
    'mime_type', v.mime_type,
    'title', t.title,
    'caption', t.caption,
    'tags', to_jsonb(public.normalize_publication_tags(t.tags)),
    'privacy', t.privacy,
    'scheduled_at', t.scheduled_at
  );
end;
$$;

create or replace function public.approve_publication(p_target_id uuid, p_fingerprint text)
returns public.approvals
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := auth.uid();
  t      public.publication_targets;
  v      public.asset_versions;
  a      public.approvals;
  v_ttl  integer;
  v_exp  timestamptz;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '42501';
  end if;
  if not public.can_approve() then
    raise exception 'Tu rol no permite aprobar publicaciones' using errcode = '42501';
  end if;

  select * into t from public.publication_targets
  where id = p_target_id and owner_id = v_uid for update;
  if not found then
    raise exception 'Destino de publicación no encontrado' using errcode = 'P0002';
  end if;
  if t.status <> 'awaiting_approval' then
    raise exception 'Este destino no está pendiente de aprobación (estado: %)', t.status using errcode = '55000';
  end if;
  if t.fingerprint <> p_fingerprint then
    raise exception 'Los datos cambiaron desde que los revisaste. Vuelve a revisarlos antes de aprobar.'
      using errcode = '40001';
  end if;
  if t.scheduled_at is not null and t.scheduled_at <= now() then
    raise exception 'La fecha programada ya pasó; cámbiala antes de aprobar' using errcode = '22007';
  end if;

  select * into v from public.asset_versions where id = t.asset_version_id;
  if v.storage_deleted_at is not null then
    raise exception 'El archivo de esta versión ya no está disponible' using errcode = '55000';
  end if;

  select approval_ttl_hours into v_ttl from public.settings where owner_id = v_uid;
  v_exp := coalesce(t.scheduled_at + interval '1 hour', now() + make_interval(hours => coalesce(v_ttl, 168)));

  insert into public.approvals (owner_id, publication_target_id, fingerprint, snapshot, approved_by, expires_at)
  values (v_uid, t.id, t.fingerprint,
          jsonb_build_object(
            'asset_version_id', v.id, 'asset_version', v.version, 'sha256', v.sha256,
            'platform', t.platform, 'social_account_id', t.social_account_id,
            'title', t.title, 'caption', t.caption, 'tags', to_jsonb(t.tags),
            'privacy', t.privacy, 'scheduled_at', t.scheduled_at,
            'pinned_comment', t.pinned_comment),
          v_uid, v_exp)
  returning * into a;

  update public.publication_targets set status = 'approved' where id = t.id;
  perform private.write_audit(v_uid, 'approval.granted', 'publication_targets', t.id::text,
    null, jsonb_build_object('approval_id', a.id, 'fingerprint', a.fingerprint, 'expires_at', a.expires_at));
  return a;
end;
$$;

-- Para TikTok e Instagram el texto publicado es descripción + hashtags: máximo 2200 caracteres.
create function private.check_platform_limits() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_len integer;
begin
  if new.platform in ('tiktok', 'instagram') then
    select char_length(new.caption) + coalesce(sum(char_length(t) + 2), 0)
      into v_len from unnest(public.normalize_publication_tags(new.tags)) t;
    if v_len > 2200 then
      raise exception 'En % la descripción con hashtags admite como máximo 2200 caracteres (ahora %)',
        new.platform, v_len using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
create trigger publication_targets_platform_limits before insert or update on public.publication_targets
  for each row execute function private.check_platform_limits();

-- -----------------------------------------------------------------------------
-- «Ya lo publiqué»: registra una publicación hecha a mano con la versión aprobada.
-- -----------------------------------------------------------------------------
create function public.register_manual_publication(p_target_id uuid, p_url text)
returns public.publications
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := auth.uid();
  t      public.publication_targets;
  a      public.approvals;
  v      public.asset_versions;
  acc    public.social_accounts;
  v_url  text := btrim(coalesce(p_url, ''));
  v_fp   text;
  p      public.publications;
begin
  if v_uid is null or not public.can_approve() then
    raise exception 'Tu rol no permite registrar publicaciones' using errcode = '42501';
  end if;

  select * into t from public.publication_targets where id = p_target_id and owner_id = v_uid for update;
  if not found then
    raise exception 'Destino de publicación no encontrado' using errcode = 'P0002';
  end if;
  if t.status = 'published' then
    raise exception 'Este destino ya está registrado como publicado' using errcode = '23505';
  end if;
  if t.status <> 'approved' then
    raise exception 'Solo se puede registrar un destino aprobado (estado: %)', t.status using errcode = '55000';
  end if;

  select * into acc from public.social_accounts where id = t.social_account_id;
  if acc.status <> 'manual' then
    raise exception 'Esta cuenta no es de publicación manual' using errcode = '55000';
  end if;

  -- Solo enlaces https de la red correcta (nada de otros dominios ni esquemas).
  if char_length(v_url) > 500 or not (
       (t.platform = 'youtube' and v_url ~* '^https://((www|m)\.)?(youtube\.com/(shorts/|watch\?v=)|youtu\.be/)[A-Za-z0-9_-]{6,}')
    or (t.platform = 'tiktok' and v_url ~* '^https://((www|m|vm|vt)\.)?tiktok\.com/[A-Za-z0-9@._/-]+')
    or (t.platform = 'instagram' and v_url ~* '^https://(www\.)?instagram\.com/(reel|reels|p)/[A-Za-z0-9_-]+')) then
    raise exception 'El enlace no parece de % (copia el enlace de la publicación desde la app)', t.platform
      using errcode = '22023';
  end if;

  select * into a from public.approvals where publication_target_id = t.id and status = 'granted' for update;
  if not found then
    update public.publication_targets set status = 'awaiting_approval' where id = t.id;
    raise exception 'No hay una aprobación vigente para este destino' using errcode = '55000';
  end if;
  if a.expires_at <= now() then
    update public.approvals set status = 'expired' where id = a.id;
    update public.publication_targets set status = 'awaiting_approval' where id = t.id;
    perform private.write_audit(v_uid, 'approval.expired', 'approvals', a.id::text);
    raise exception 'La aprobación caducó; vuelve a revisarlo y aprobarlo' using errcode = '55000';
  end if;

  select * into v from public.asset_versions where id = t.asset_version_id;
  v_fp := public.publication_fingerprint(v.sha256, t.platform, t.social_account_id,
            t.title, t.caption, t.tags, t.privacy, t.scheduled_at, t.pinned_comment);
  if v_fp <> a.fingerprint or v_fp <> t.fingerprint then
    update public.approvals set status = 'revoked', revoked_reason = 'La huella no coincide al registrar'
     where id = a.id;
    update public.publication_targets set status = 'awaiting_approval' where id = t.id;
    perform private.write_audit(v_uid, 'publication.blocked_fingerprint', 'publication_targets', t.id::text);
    raise exception 'Los datos cambiaron desde la aprobación; vuelve a aprobarlo' using errcode = '40001';
  end if;

  -- La fecha aprobada también cuenta: no antes de 15 minutos de la hora programada.
  if t.scheduled_at is not null and t.scheduled_at > now() + interval '15 minutes' then
    raise exception 'La fecha aprobada es %; regístralo cuando esté publicado',
      to_char(t.scheduled_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI "UTC"') using errcode = '22007';
  end if;

  begin
    update public.approvals set status = 'consumed', consumed_at = now() where id = a.id;
    insert into public.publications (owner_id, publication_target_id, approval_id, asset_version_id, platform,
                                     social_account_id, idempotency_key, status, external_url, worker, published_at)
    values (v_uid, t.id, a.id, v.id, t.platform, t.social_account_id, 'manual:' || a.id::text,
            'published', v_url, 'manual', now())
    returning * into p;
  exception when unique_violation then
    raise exception 'Esta versión ya está registrada como publicada en esta cuenta' using errcode = '23505';
  end;

  update public.publication_targets set status = 'published', last_error = null where id = t.id;
  update public.content_items set status = 'published' where id = t.content_item_id and status = 'ready';
  perform private.write_audit(v_uid, 'publication.manual_registered', 'publications', p.id::text, null,
    jsonb_build_object('approval_id', a.id, 'fingerprint', a.fingerprint, 'platform', t.platform, 'url', v_url));
  return p;
end;
$$;

revoke execute on function public.register_manual_publication(uuid, text) from public, anon;
grant execute on function public.register_manual_publication(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Radar: ajustes del nicho y sugerencias diarias.
-- -----------------------------------------------------------------------------
alter table public.settings
  add column niche_topics  text[] not null default '{}' check (cardinality(niche_topics) <= 10),
  add column manual_trends text not null default '' check (char_length(manual_trends) <= 2000),
  add column radar_region  text not null default 'MX' check (radar_region ~ '^[A-Z]{2}$'),
  add column radar_auto    boolean not null default false;
comment on column public.settings.manual_trends is
  'Hashtags o sonidos que la persona copia a mano (p. ej. de TikTok Creative Center). No se hace scraping.';
comment on column public.settings.radar_auto is
  'Si es true, el ciclo diario genera sugerencias con Gemini (cuenta para el límite diario de IA).';

alter table public.trends drop constraint trends_source_check;
alter table public.trends add constraint trends_source_check
  check (source in ('mock', 'youtube', 'manual', 'wikipedia'));

create table public.suggestions (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 160),
  hook            text not null check (char_length(hook) between 1 and 300),
  angle           text not null default '' check (char_length(angle) <= 800),
  why_now         text not null default '' check (char_length(why_now) <= 500),
  own_take        text not null default '' check (char_length(own_take) <= 500),
  format          text not null default 'animado' check (format in ('animado', 'auto')),
  tone            text check (char_length(tone) <= 20),
  refs            jsonb not null default '[]'::jsonb check (jsonb_typeof(refs) = 'array'),
  origin          text not null default 'manual' check (origin in ('manual', 'auto', 'cron')),
  status          text not null default 'new' check (status in ('new', 'used', 'dismissed')),
  content_item_id uuid references public.content_items (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index suggestions_owner_idx on public.suggestions (owner_id, status, created_at desc);

alter table public.suggestions enable row level security;
create policy "sugerencias: ver las propias" on public.suggestions
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "sugerencias: crear las propias" on public.suggestions
  for insert to authenticated with check (owner_id = (select auth.uid()) and public.can_edit());
create policy "sugerencias: editar las propias" on public.suggestions
  for update to authenticated using (owner_id = (select auth.uid()) and public.can_edit())
  with check (owner_id = (select auth.uid()));
create policy "sugerencias: borrar las propias" on public.suggestions
  for delete to authenticated using (owner_id = (select auth.uid()) and public.can_edit());
grant select, insert, update, delete on public.suggestions to authenticated;
grant select, insert, update, delete on public.suggestions to service_role;

-- Límite diario de IA para el ciclo automático (servidor). Misma regla que reserve_ai_call().
create function public.reserve_ai_call_for(p_owner uuid, p_provider text, p_operation text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_limit integer;
  v_used  integer;
  v_id    bigint;
begin
  if p_provider not in ('gemini', 'mock') or char_length(p_operation) not between 1 and 40 then
    raise exception 'Proveedor u operación no válidos' using errcode = '22023';
  end if;
  select daily_ai_limit into v_limit from public.settings where owner_id = p_owner for update;
  if not found then
    raise exception 'Usuario sin ajustes' using errcode = 'P0002';
  end if;
  select count(*) into v_used from public.ai_usage
   where owner_id = p_owner and created_at >= date_trunc('day', now());
  if v_used >= coalesce(v_limit, 0) then
    raise exception 'Límite diario de IA alcanzado (%)', v_limit using errcode = 'P0001', hint = 'ai_daily_limit';
  end if;
  insert into public.ai_usage (owner_id, provider, operation) values (p_owner, p_provider, p_operation)
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.reserve_ai_call_for(uuid, text, text) from public, anon, authenticated;
grant execute on function public.reserve_ai_call_for(uuid, text, text) to service_role;
