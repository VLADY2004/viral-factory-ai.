-- =============================================================================
-- Viral Factory Lite · 0200 · Contenido
-- Tendencias, ideas, piezas de contenido (máquina de estados), versiones de
-- archivo inmutables y controles de calidad.
-- =============================================================================

create type public.content_status as enum
  ('idea', 'script', 'editing', 'qc', 'ready', 'published', 'archived');

-- -----------------------------------------------------------------------------
-- Tendencias e ideas
-- -----------------------------------------------------------------------------
create table public.trends (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source      text not null check (source in ('mock', 'youtube', 'manual')),
  region      text not null default 'ES' check (char_length(region) between 2 and 8),
  category    text,
  title       text not null check (char_length(title) between 1 and 300),
  external_id text,
  views       bigint check (views >= 0),
  fetched_at  timestamptz not null default now()
);
create index trends_owner_idx on public.trends (owner_id, fetched_at desc);

create table public.ideas (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trend_id   uuid references public.trends (id) on delete set null,
  title      text not null check (char_length(title) between 1 and 200),
  angle      text check (char_length(angle) <= 2000),
  status     text not null default 'new' check (status in ('new', 'in_progress', 'used', 'discarded')),
  created_at timestamptz not null default now()
);
create index ideas_owner_idx on public.ideas (owner_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Piezas de contenido
-- -----------------------------------------------------------------------------
create table public.content_items (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id       uuid references public.ideas (id) on delete set null,
  title         text not null check (char_length(title) between 1 and 200),
  script        text check (char_length(script) <= 20000),
  hooks         jsonb not null default '[]'::jsonb check (jsonb_typeof(hooks) = 'array'),
  selected_hook text check (char_length(selected_hook) <= 500),
  status        public.content_status not null default 'idea',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index content_items_owner_idx on public.content_items (owner_id, updated_at desc);

-- Transiciones permitidas. Debe coincidir con src/server/domain/workflow.ts
create function public.content_transition_allowed(p_from public.content_status, p_to public.content_status)
returns boolean language sql immutable as $$
  select p_from = p_to or (p_from, p_to) in (
    ('idea'::public.content_status,  'script'::public.content_status),
    ('idea',      'archived'),
    ('script',    'editing'),
    ('script',    'idea'),
    ('script',    'archived'),
    ('editing',   'qc'),
    ('editing',   'script'),
    ('editing',   'archived'),
    ('qc',        'ready'),
    ('qc',        'editing'),
    ('qc',        'archived'),
    ('ready',     'editing'),
    ('ready',     'published'),
    ('ready',     'archived'),
    ('published', 'archived'),
    ('archived',  'idea')
  );
$$;

-- SECURITY INVOKER a propósito (ver private.is_system()).
create function private.enforce_content_transition() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    if not public.content_transition_allowed(old.status, new.status) then
      raise exception 'Transición no permitida: % → %', old.status, new.status using errcode = '23514';
    end if;
    -- "Lista" exige al menos una versión de vídeo con control de calidad superado.
    if new.status = 'ready' and not exists (
      select 1 from public.asset_versions v
      join public.qc_reports q on q.asset_version_id = v.id and q.passed
      where v.content_item_id = new.id
    ) then
      raise exception 'Para marcarla como lista necesita una versión con control de calidad superado'
        using errcode = '23514';
    end if;
    -- "Publicada" solo la fija el sistema al completar una publicación.
    if new.status = 'published' and not private.is_system() then
      raise exception 'El estado "publicada" solo lo asigna el sistema' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger content_items_transition before update on public.content_items
  for each row execute function private.enforce_content_transition();
create trigger content_items_touch before update on public.content_items
  for each row execute function private.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Versiones de archivo (inmutables)
-- -----------------------------------------------------------------------------
create table public.asset_versions (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content_item_id    uuid not null references public.content_items (id) on delete cascade,
  version            integer not null default 0,
  storage_path       text not null unique,
  sha256             text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  mime_type          text not null check (mime_type in
                       ('video/mp4', 'video/webm', 'video/quicktime', 'image/png', 'image/jpeg', 'image/webp')),
  size_bytes         bigint not null check (size_bytes > 0),
  duration_s         numeric(8, 2) check (duration_s >= 0),
  width              integer check (width > 0),
  height             integer check (height > 0),
  source             text not null default 'upload' check (source in ('upload', 'editor', 'seed')),
  storage_deleted_at timestamptz,
  created_at         timestamptz not null default now(),
  unique (content_item_id, version)
);
create index asset_versions_item_idx on public.asset_versions (content_item_id, version desc);

create function private.prepare_asset_version() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_item_owner uuid;
begin
  select owner_id into v_item_owner from public.content_items where id = new.content_item_id for update;
  if v_item_owner is null or v_item_owner <> new.owner_id then
    raise exception 'La pieza de contenido no pertenece al usuario' using errcode = '42501';
  end if;
  if split_part(new.storage_path, '/', 1) <> new.owner_id::text then
    raise exception 'La ruta del archivo debe empezar por el id del propietario' using errcode = '23514';
  end if;
  select coalesce(max(version), 0) + 1 into new.version
  from public.asset_versions where content_item_id = new.content_item_id;
  return new;
end;
$$;

create trigger asset_versions_prepare before insert on public.asset_versions
  for each row execute function private.prepare_asset_version();

-- Una versión no se modifica nunca. Solo se puede marcar que su archivo se borró del almacenamiento.
create function private.asset_version_immutable() returns trigger
language plpgsql as $$
begin
  if (to_jsonb(new) - 'storage_deleted_at') <> (to_jsonb(old) - 'storage_deleted_at')
     or (old.storage_deleted_at is not null and new.storage_deleted_at is distinct from old.storage_deleted_at) then
    raise exception 'Las versiones de archivo son inmutables; sube una versión nueva' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger asset_versions_immutable before update on public.asset_versions
  for each row execute function private.asset_version_immutable();

-- -----------------------------------------------------------------------------
-- Control de calidad
-- -----------------------------------------------------------------------------
create table public.qc_reports (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  asset_version_id uuid not null references public.asset_versions (id) on delete cascade,
  checks           jsonb not null check (jsonb_typeof(checks) = 'array'),
  passed           boolean not null,
  notes            text check (char_length(notes) <= 2000),
  created_at       timestamptz not null default now()
);
create index qc_reports_version_idx on public.qc_reports (asset_version_id, created_at desc);

-- -----------------------------------------------------------------------------
-- RLS: cada usuario solo ve y modifica lo suyo; escribir exige rol de edición.
-- -----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['trends', 'ideas', 'content_items', 'asset_versions', 'qc_reports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "%1$s: ver lo propio" on public.%1$I
      for select to authenticated using (owner_id = (select auth.uid()))$p$, t);
    execute format($p$create policy "%1$s: crear lo propio" on public.%1$I
      for insert to authenticated with check (owner_id = (select auth.uid()) and public.can_edit())$p$, t);
    execute format($p$create policy "%1$s: borrar lo propio" on public.%1$I
      for delete to authenticated using (owner_id = (select auth.uid()) and public.can_edit())$p$, t);
  end loop;
  foreach t in array array['trends', 'ideas', 'content_items', 'asset_versions'] loop
    execute format($p$create policy "%1$s: editar lo propio" on public.%1$I
      for update to authenticated
      using (owner_id = (select auth.uid()) and public.can_edit())
      with check (owner_id = (select auth.uid()))$p$, t);
  end loop;
end;
$$;
