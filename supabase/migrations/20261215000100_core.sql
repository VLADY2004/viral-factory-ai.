-- =============================================================================
-- Viral Factory Lite · 0100 · Núcleo
-- Perfiles, roles, ajustes (modo gratuito), auditoría append-only y utilidades.
-- =============================================================================

-- Esquema privado: funciones internas que NO se exponen por la API (PostgREST).
create schema if not exists private;
-- "authenticated" necesita USAGE para que los triggers SECURITY INVOKER puedan llamar
-- a funciones auxiliares. El esquema no está en la API, así que no se puede invocar desde fuera.
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create type public.app_role as enum ('owner', 'admin', 'editor', 'reviewer', 'viewer');

-- -----------------------------------------------------------------------------
-- Perfiles y ajustes
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  role         public.app_role not null default 'owner',
  created_at   timestamptz not null default now()
);
comment on table public.profiles is 'Perfil de cada usuario. El rol solo lo cambia el sistema (service_role).';

create table public.settings (
  owner_id            uuid primary key references auth.users (id) on delete cascade,
  free_mode           boolean not null default true,
  ai_provider         text not null default 'manual'
                        check (ai_provider in ('manual', 'mock', 'gemini', 'ollama')),
  daily_ai_limit      integer not null default 50 check (daily_ai_limit between 0 and 10000),
  max_video_seconds   integer not null default 180 check (max_video_seconds between 5 and 180),
  approval_ttl_hours  integer not null default 168 check (approval_ttl_hours between 1 and 720),
  brand_kit           jsonb not null default '{}'::jsonb,
  updated_at          timestamptz not null default now()
);
comment on column public.settings.free_mode is
  'Modo gratuito: bloquea en base de datos cualquier proveedor o trabajo de pago.';

-- -----------------------------------------------------------------------------
-- Auditoría (solo inserción)
-- Sin claves foráneas a propósito: el registro debe sobrevivir a borrados.
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id         bigint generated always as identity primary key,
  owner_id   uuid,
  actor_id   uuid,
  action     text not null,
  entity     text not null,
  entity_id  text,
  before     jsonb,
  after      jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_owner_created_idx on public.audit_log (owner_id, created_at desc);

create function private.forbid_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'La tabla % es de solo inserción', tg_table_name using errcode = '42501';
end;
$$;

create trigger audit_log_no_update_delete
  before update or delete on public.audit_log
  for each row execute function private.forbid_mutation();
create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function private.forbid_mutation();

-- Registro explícito de eventos de dominio (aprobación concedida, publicación, etc.)
create function private.write_audit(
  p_owner uuid, p_action text, p_entity text, p_entity_id text,
  p_before jsonb default null, p_after jsonb default null
) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (owner_id, actor_id, action, entity, entity_id, before, after)
  values (p_owner, auth.uid(), p_action, p_entity, p_entity_id, p_before, p_after);
$$;

-- Trigger genérico de auditoría para tablas sensibles.
create function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_before jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_after  jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_owner  uuid;
  v_id     text;
begin
  if tg_op = 'UPDATE' and v_before = v_after then
    return new;
  end if;
  v_owner := coalesce(v_after ->> 'owner_id', v_before ->> 'owner_id',
                      v_after ->> 'id', v_before ->> 'id')::uuid;
  v_id := coalesce(v_after ->> 'id', v_before ->> 'id', v_after ->> 'owner_id', v_before ->> 'owner_id');
  insert into public.audit_log (owner_id, actor_id, action, entity, entity_id, before, after)
  values (v_owner, auth.uid(), lower(tg_op), tg_table_name, v_id, v_before, v_after);
  return coalesce(new, old);
end;
$$;

-- -----------------------------------------------------------------------------
-- Utilidades
-- -----------------------------------------------------------------------------
create function private.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ¿Se ejecuta como el sistema (funciones SECURITY DEFINER o service_role) y no como un cliente?
create function private.is_system() returns boolean
language sql stable as $$
  select current_user not in ('authenticated', 'anon');
$$;

create function public.current_app_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid();
$$;

create function public.can_edit() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select role in ('owner', 'admin', 'editor') from public.profiles where id = auth.uid()),
    false);
$$;

create function public.can_approve() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select role in ('owner', 'admin', 'reviewer') from public.profiles where id = auth.uid()),
    false);
$$;

-- Alta automática de perfil y ajustes al registrarse un usuario.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  insert into public.settings (owner_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create trigger settings_touch before update on public.settings
  for each row execute function private.touch_updated_at();
create trigger settings_audit after insert or update on public.settings
  for each row execute function private.audit_row();
create trigger profiles_audit after update on public.profiles
  for each row execute function private.audit_row();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.profiles  enable row level security;
alter table public.settings  enable row level security;
alter table public.audit_log enable row level security;

create policy "perfil: ver el propio" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "perfil: editar el propio" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "ajustes: ver los propios" on public.settings
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "ajustes: editar los propios" on public.settings
  for update to authenticated
  using (owner_id = (select auth.uid()) and public.can_edit())
  with check (owner_id = (select auth.uid()));

create policy "auditoría: ver la propia" on public.audit_log
  for select to authenticated using (owner_id = (select auth.uid()));

-- El usuario solo puede cambiar su nombre visible, nunca su rol.
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;
-- Los ajustes se editan, pero no se insertan ni se borran desde el cliente.
revoke insert, delete on public.settings from authenticated;
revoke insert, update, delete on public.audit_log from authenticated;
