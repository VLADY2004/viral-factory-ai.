-- =============================================================================
-- Viral Factory Lite · 0300 · Publicación segura
--
-- Garantías que se aplican AQUÍ, en la base de datos (no solo en la app):
--  1. Cada destino de publicación tiene una huella (fingerprint) SHA-256 de:
--     hash del archivo + plataforma + cuenta + título + caption + etiquetas +
--     privacidad + fecha programada.
--  2. Una aprobación se concede sobre una huella exacta. Si cualquier dato
--     cambia, la huella cambia y las aprobaciones vigentes se revocan solas.
--  3. Publicar exige una aprobación vigente, no caducada y de un solo uso,
--     y se vuelve a calcular la huella justo antes de publicar.
--  4. No se puede publicar dos veces la misma versión en la misma cuenta.
--  5. Con el modo gratuito activo no se puede activar ningún proveedor de pago.
-- =============================================================================

create type public.platform as enum ('youtube', 'instagram', 'tiktok');
create type public.privacy as enum ('private', 'unlisted', 'public');
create type public.approval_status as enum ('granted', 'revoked', 'consumed', 'expired');
create type public.publication_status as enum ('publishing', 'published', 'failed');
create type public.provider_status as enum ('pending', 'active', 'disabled');

-- -----------------------------------------------------------------------------
-- Cuentas sociales (tokens OAuth cifrados en Supabase Vault, nunca contraseñas)
-- -----------------------------------------------------------------------------
create table public.social_accounts (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform            public.platform not null,
  external_account_id text not null,
  display_name        text not null check (char_length(display_name) between 1 and 120),
  scopes              text[] not null default '{}',
  token_secret_id     uuid,          -- referencia a vault.secrets; el token nunca se guarda en claro
  token_expires_at    timestamptz,
  status              text not null default 'mock' check (status in ('mock', 'connected', 'expired', 'revoked')),
  created_at          timestamptz not null default now(),
  unique (owner_id, platform, external_account_id)
);

-- -----------------------------------------------------------------------------
-- Proveedores (IA, tendencias, redes). "pending" = falta configuración.
-- -----------------------------------------------------------------------------
create table public.provider_configs (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind                 text not null check (kind in ('llm', 'trends', 'social', 'voice', 'video')),
  provider             text not null check (char_length(provider) between 1 and 60),
  is_paid              boolean not null default false,
  status               public.provider_status not null default 'pending',
  missing_requirements jsonb not null default '[]'::jsonb check (jsonb_typeof(missing_requirements) = 'array'),
  config               jsonb not null default '{}'::jsonb,
  updated_at           timestamptz not null default now(),
  unique (owner_id, kind, provider)
);

create function private.enforce_free_mode_provider() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_paid and new.status = 'active' and exists (
    select 1 from public.settings s where s.owner_id = new.owner_id and s.free_mode
  ) then
    raise exception 'Modo gratuito activo: no se puede activar un proveedor de pago (%)', new.provider
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger provider_configs_free_mode before insert or update on public.provider_configs
  for each row execute function private.enforce_free_mode_provider();
create trigger provider_configs_touch before update on public.provider_configs
  for each row execute function private.touch_updated_at();

-- Al reactivar el modo gratuito se desactivan los proveedores de pago.
create function private.on_free_mode_enabled() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.free_mode and not old.free_mode then
    update public.provider_configs set status = 'disabled'
    where owner_id = new.owner_id and is_paid and status = 'active';
  end if;
  return new;
end;
$$;

create trigger settings_free_mode_enabled after update of free_mode on public.settings
  for each row execute function private.on_free_mode_enabled();

-- -----------------------------------------------------------------------------
-- Huella de aprobación
-- -----------------------------------------------------------------------------
create function public.normalize_publication_text(p_text text) returns text
language sql immutable as $$
  select btrim(normalize(replace(coalesce(p_text, ''), E'\r\n', E'\n'), NFC), E' \t\n\r');
$$;

-- Etiquetas: sin '#', sin espacios sobrantes, sin vacías ni duplicadas, en orden estable.
-- Se respetan mayúsculas: cambiar "IA" por "ia" exige una nueva aprobación.
create function public.normalize_publication_tags(p_tags text[]) returns text[]
language sql immutable as $$
  select coalesce(array_agg(t order by t collate "C"), '{}')
  from (
    select distinct public.normalize_publication_text(ltrim(btrim(tag), '#')) as t
    from unnest(coalesce(p_tags, '{}')) as tag
  ) s
  where t <> '';
$$;

create function public.publication_fingerprint(
  p_sha256 text, p_platform public.platform, p_social_account_id uuid,
  p_title text, p_caption text, p_tags text[], p_privacy public.privacy, p_scheduled_at timestamptz
) returns text
language sql stable set search_path = '' as $$
  select encode(extensions.digest(convert_to(jsonb_build_array(
    'vfa-fp-v1',
    p_sha256,
    p_platform::text,
    p_social_account_id::text,
    public.normalize_publication_text(p_title),
    public.normalize_publication_text(p_caption),
    to_jsonb(public.normalize_publication_tags(p_tags)),
    p_privacy::text,
    coalesce(to_char(date_trunc('second', p_scheduled_at) at time zone 'UTC',
                     'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'inmediata')
  )::text, 'UTF8'), 'sha256'), 'hex');
$$;

-- -----------------------------------------------------------------------------
-- Destinos de publicación (qué archivo, dónde, con qué texto y cuándo)
-- -----------------------------------------------------------------------------
create table public.publication_targets (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content_item_id   uuid not null references public.content_items (id) on delete cascade,
  asset_version_id  uuid not null references public.asset_versions (id) on delete restrict,
  platform          public.platform not null,
  social_account_id uuid not null references public.social_accounts (id) on delete restrict,
  title             text not null check (char_length(title) between 1 and 100),
  caption           text not null default '' check (char_length(caption) <= 5000),
  tags              text[] not null default '{}' check (cardinality(tags) <= 30),
  privacy           public.privacy not null default 'private',
  scheduled_at      timestamptz,
  fingerprint       text not null default '',
  status            text not null default 'draft' check (status in
                      ('draft', 'awaiting_approval', 'approved', 'publishing', 'published', 'failed', 'cancelled')),
  last_error        text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index publication_targets_owner_idx on public.publication_targets (owner_id, updated_at desc);
create index publication_targets_item_idx on public.publication_targets (content_item_id);

create table public.approvals (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid not null references auth.users (id) on delete cascade,
  publication_target_id uuid not null references public.publication_targets (id) on delete cascade,
  fingerprint           text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  snapshot              jsonb not null,  -- lo que exactamente vio y aprobó la persona
  status                public.approval_status not null default 'granted',
  approved_by           uuid not null,
  approved_at           timestamptz not null default now(),
  expires_at            timestamptz not null,
  revoked_reason        text,
  consumed_at           timestamptz
);
-- Como mucho una aprobación vigente por destino.
create unique index approvals_one_granted_per_target
  on public.approvals (publication_target_id) where status = 'granted';
create index approvals_owner_idx on public.approvals (owner_id, approved_at desc);

create table public.publications (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid not null references auth.users (id) on delete cascade,
  publication_target_id uuid not null references public.publication_targets (id) on delete restrict,
  approval_id           uuid not null unique references public.approvals (id) on delete restrict,
  asset_version_id      uuid not null references public.asset_versions (id) on delete restrict,
  platform              public.platform not null,
  social_account_id     uuid not null references public.social_accounts (id) on delete restrict,
  idempotency_key       text not null unique,
  status                public.publication_status not null default 'publishing',
  external_id           text,
  external_url          text,
  response              jsonb,
  error                 text,
  worker                text,
  started_at            timestamptz not null default now(),
  published_at          timestamptz
);
-- Prevención de duplicados: misma versión + plataforma + cuenta solo una vez.
create unique index publications_no_duplicates
  on public.publications (asset_version_id, platform, social_account_id)
  where status in ('publishing', 'published');
create index publications_owner_idx on public.publications (owner_id, started_at desc);

-- -----------------------------------------------------------------------------
-- Triggers de destinos
-- -----------------------------------------------------------------------------
-- SECURITY INVOKER a propósito: private.is_system() debe ver quién ejecuta realmente
-- (un cliente "authenticated" o una función del sistema).
create function private.prepare_publication_target() returns trigger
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
    new.title, new.caption, new.tags, new.privacy, new.scheduled_at);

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

create trigger publication_targets_prepare before insert or update on public.publication_targets
  for each row execute function private.prepare_publication_target();

-- Pasar a "pendiente de aprobación" exige control de calidad superado.
create function private.require_qc_for_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'awaiting_approval' and (tg_op = 'INSERT' or old.status is distinct from 'awaiting_approval')
     and not exists (select 1 from public.qc_reports q
                     where q.asset_version_id = new.asset_version_id and q.passed) then
    raise exception 'La versión del vídeo no ha superado el control de calidad' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger publication_targets_require_qc before insert or update on public.publication_targets
  for each row execute function private.require_qc_for_review();

-- Si la huella cambia, se revocan las aprobaciones vigentes.
create function private.revoke_on_fingerprint_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.fingerprint <> old.fingerprint then
    update public.approvals
       set status = 'revoked',
           revoked_reason = 'Invalidada automáticamente: cambió el archivo, el texto, la plataforma, la cuenta, la privacidad o la fecha'
     where publication_target_id = new.id and status = 'granted';
    if found then
      perform private.write_audit(new.owner_id, 'approval.auto_revoked', 'publication_targets', new.id::text,
        jsonb_build_object('fingerprint', old.fingerprint), jsonb_build_object('fingerprint', new.fingerprint));
    end if;
  end if;
  return new;
end;
$$;

create trigger publication_targets_revoke after update on public.publication_targets
  for each row execute function private.revoke_on_fingerprint_change();

create trigger publication_targets_audit after insert or update or delete on public.publication_targets
  for each row execute function private.audit_row();

-- -----------------------------------------------------------------------------
-- Integridad de aprobaciones y publicaciones
-- -----------------------------------------------------------------------------
create function private.approval_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Las aprobaciones no se borran' using errcode = '42501';
  end if;
  if (to_jsonb(new) - array['status', 'revoked_reason', 'consumed_at'])
     <> (to_jsonb(old) - array['status', 'revoked_reason', 'consumed_at']) then
    raise exception 'Los datos de una aprobación son inmutables' using errcode = '42501';
  end if;
  if new.status is distinct from old.status and old.status <> 'granted' then
    raise exception 'Una aprobación % ya no puede cambiar de estado', old.status using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger approvals_guard before update on public.approvals
  for each row execute function private.approval_guard();
create trigger approvals_audit after insert or update on public.approvals
  for each row execute function private.audit_row();

create function private.publication_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ok boolean;
begin
  if tg_op = 'INSERT' then
    select exists (
      select 1 from public.approvals a
      where a.id = new.approval_id and a.status = 'consumed'
        and a.publication_target_id = new.publication_target_id and a.owner_id = new.owner_id
    ) into v_ok;
    if not v_ok then
      raise exception 'Toda publicación necesita una aprobación explícita consumida' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if old.status <> 'publishing' and new.status is distinct from old.status then
      raise exception 'Una publicación % ya no puede cambiar de estado', old.status using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger publications_guard before insert or update on public.publications
  for each row execute function private.publication_guard();
create trigger publications_audit after insert or update on public.publications
  for each row execute function private.audit_row();
create trigger social_accounts_audit after insert or update or delete on public.social_accounts
  for each row execute function private.audit_row();
create trigger provider_configs_audit after insert or update or delete on public.provider_configs
  for each row execute function private.audit_row();

-- -----------------------------------------------------------------------------
-- RPC para personas (rol authenticated)
-- -----------------------------------------------------------------------------

-- Aprobar exactamente lo que la persona ha revisado (identificado por su huella).
create function public.approve_publication(p_target_id uuid, p_fingerprint text)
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
            'privacy', t.privacy, 'scheduled_at', t.scheduled_at),
          v_uid, v_exp)
  returning * into a;

  update public.publication_targets set status = 'approved' where id = t.id;
  perform private.write_audit(v_uid, 'approval.granted', 'publication_targets', t.id::text,
    null, jsonb_build_object('approval_id', a.id, 'fingerprint', a.fingerprint, 'expires_at', a.expires_at));
  return a;
end;
$$;

create function public.revoke_approval(p_approval_id uuid, p_reason text default null)
returns public.approvals
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  a     public.approvals;
begin
  update public.approvals
     set status = 'revoked',
         revoked_reason = coalesce(nullif(btrim(p_reason), ''), 'Revocada manualmente')
   where id = p_approval_id and owner_id = v_uid and status = 'granted'
  returning * into a;
  if not found then
    raise exception 'Aprobación vigente no encontrada' using errcode = 'P0002';
  end if;
  update public.publication_targets set status = 'awaiting_approval'
   where id = a.publication_target_id and status = 'approved';
  perform private.write_audit(v_uid, 'approval.revoked', 'approvals', a.id::text, null,
    jsonb_build_object('reason', a.revoked_reason));
  return a;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC del sistema (solo service_role: el publicador del servidor)
-- Devuelven jsonb {ok, reason, ...} para que los rechazos queden persistidos.
-- -----------------------------------------------------------------------------
create function public.start_publication(p_target_id uuid, p_worker text)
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
            t.title, t.caption, t.tags, t.privacy, t.scheduled_at);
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

create function public.complete_publication(
  p_publication_id uuid, p_external_id text, p_external_url text default null, p_response jsonb default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p public.publications;
begin
  update public.publications
     set status = 'published', external_id = p_external_id, external_url = p_external_url,
         response = p_response, published_at = now()
   where id = p_publication_id and status = 'publishing'
  returning * into p;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_publishing');
  end if;
  update public.publication_targets set status = 'published' where id = p.publication_target_id;
  update public.content_items c set status = 'published'
   from public.publication_targets t
   where t.id = p.publication_target_id and c.id = t.content_item_id and c.status = 'ready';
  perform private.write_audit(p.owner_id, 'publication.published', 'publications', p.id::text, null,
    jsonb_build_object('external_id', p_external_id, 'platform', p.platform));
  return jsonb_build_object('ok', true, 'publication_id', p.id);
end;
$$;

create function public.fail_publication(p_publication_id uuid, p_error text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p public.publications;
begin
  update public.publications set status = 'failed', error = left(p_error, 2000)
   where id = p_publication_id and status = 'publishing'
  returning * into p;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_publishing');
  end if;
  -- La aprobación ya se consumió: para reintentar hace falta aprobar de nuevo.
  update public.publication_targets set status = 'failed', last_error = left(p_error, 2000)
   where id = p.publication_target_id;
  perform private.write_audit(p.owner_id, 'publication.failed', 'publications', p.id::text, null,
    jsonb_build_object('error', left(p_error, 500)));
  return jsonb_build_object('ok', true, 'publication_id', p.id);
end;
$$;

-- Un destino fallido puede volver a borrador para corregirlo y aprobarlo otra vez.
create function public.reset_failed_target(p_target_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.publication_targets set status = 'draft'
   where id = p_target_id and owner_id = auth.uid() and status = 'failed';
  if not found then
    raise exception 'Destino fallido no encontrado' using errcode = 'P0002';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- RLS y permisos
-- -----------------------------------------------------------------------------
alter table public.social_accounts     enable row level security;
alter table public.provider_configs    enable row level security;
alter table public.publication_targets enable row level security;
alter table public.approvals           enable row level security;
alter table public.publications        enable row level security;

create policy "cuentas: ver las propias" on public.social_accounts
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "cuentas: borrar las propias" on public.social_accounts
  for delete to authenticated using (owner_id = (select auth.uid()) and public.can_edit());
-- Alta y edición de cuentas: solo el servidor (flujo OAuth) con service_role.

create policy "proveedores: ver los propios" on public.provider_configs
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "proveedores: crear los propios" on public.provider_configs
  for insert to authenticated with check (owner_id = (select auth.uid()) and public.can_edit());
create policy "proveedores: editar los propios" on public.provider_configs
  for update to authenticated using (owner_id = (select auth.uid()) and public.can_edit())
  with check (owner_id = (select auth.uid()));

create policy "destinos: ver los propios" on public.publication_targets
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "destinos: crear los propios" on public.publication_targets
  for insert to authenticated with check (owner_id = (select auth.uid()) and public.can_edit());
create policy "destinos: editar los propios" on public.publication_targets
  for update to authenticated using (owner_id = (select auth.uid()) and public.can_edit())
  with check (owner_id = (select auth.uid()));
create policy "destinos: borrar borradores propios" on public.publication_targets
  for delete to authenticated
  using (owner_id = (select auth.uid()) and public.can_edit() and status in ('draft', 'cancelled', 'awaiting_approval'));

create policy "aprobaciones: ver las propias" on public.approvals
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "publicaciones: ver las propias" on public.publications
  for select to authenticated using (owner_id = (select auth.uid()));

-- Aprobaciones y publicaciones solo se escriben mediante las funciones anteriores.
revoke insert, update, delete on public.approvals, public.publications from authenticated;
revoke insert, update on public.social_accounts from authenticated;

revoke execute on function public.approve_publication(uuid, text) from public, anon;
revoke execute on function public.revoke_approval(uuid, text) from public, anon;
revoke execute on function public.reset_failed_target(uuid) from public, anon;
grant execute on function public.approve_publication(uuid, text) to authenticated;
grant execute on function public.revoke_approval(uuid, text) to authenticated;
grant execute on function public.reset_failed_target(uuid) to authenticated;

revoke execute on function public.start_publication(uuid, text) from public, anon, authenticated;
revoke execute on function public.complete_publication(uuid, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.fail_publication(uuid, text) from public, anon, authenticated;
grant execute on function public.start_publication(uuid, text) to service_role;
grant execute on function public.complete_publication(uuid, text, text, jsonb) to service_role;
grant execute on function public.fail_publication(uuid, text) to service_role;
