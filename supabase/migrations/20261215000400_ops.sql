-- =============================================================================
-- Viral Factory Lite · 0400 · Operación
-- Cola de trabajos, uso de IA (cuota gratuita), métricas y almacenamiento.
-- =============================================================================

create type public.job_status as enum ('queued', 'running', 'succeeded', 'failed', 'cancelled');

create table public.jobs (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type            text not null check (type in ('publish', 'metrics_sync', 'storage_cleanup', 'demo')),
  status          public.job_status not null default 'queued',
  payload         jsonb not null default '{}'::jsonb,
  result          jsonb,
  is_paid         boolean not null default false,
  attempts        integer not null default 0 check (attempts >= 0),
  max_attempts    integer not null default 3 check (max_attempts between 1 and 10),
  run_after       timestamptz not null default now(),
  locked_at       timestamptz,
  locked_by       text,
  idempotency_key text not null unique,
  error           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index jobs_ready_idx on public.jobs (run_after) where status = 'queued';
create index jobs_owner_idx on public.jobs (owner_id, created_at desc);

-- Ningún trabajo de pago puede entrar en la cola con el modo gratuito activo.
create function private.enforce_free_mode_job() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_paid and exists (select 1 from public.settings s where s.owner_id = new.owner_id and s.free_mode) then
    raise exception 'Modo gratuito activo: no se pueden encolar trabajos de pago' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger jobs_free_mode before insert or update of is_paid on public.jobs
  for each row execute function private.enforce_free_mode_job();
create trigger jobs_touch before update on public.jobs
  for each row execute function private.touch_updated_at();

-- Reclama trabajos listos (o bloqueados hace más de 15 min) sin que dos workers cojan el mismo.
create function public.claim_jobs(p_worker text, p_limit integer default 5)
returns setof public.jobs
language sql security definer set search_path = '' as $$
  update public.jobs j
     set status = 'running', locked_at = now(), locked_by = p_worker, attempts = j.attempts + 1
   where j.id in (
     select id from public.jobs
      where (status = 'queued' and run_after <= now())
         or (status = 'running' and locked_at < now() - interval '15 minutes')
      order by run_after
      limit least(greatest(p_limit, 1), 50)
      for update skip locked
   )
  returning j.*;
$$;

create function public.finish_job(p_job_id uuid, p_result jsonb default null)
returns void
language sql security definer set search_path = '' as $$
  update public.jobs set status = 'succeeded', result = p_result, error = null, locked_at = null
   where id = p_job_id and status = 'running';
$$;

-- Reintento con espera exponencial (2, 4, 8… minutos) hasta max_attempts.
create function public.fail_job(p_job_id uuid, p_error text, p_retry boolean default true)
returns public.job_status
language plpgsql security definer set search_path = '' as $$
declare
  j public.jobs;
begin
  select * into j from public.jobs where id = p_job_id and status = 'running' for update;
  if not found then
    return null;
  end if;
  if p_retry and j.attempts < j.max_attempts then
    update public.jobs
       set status = 'queued', error = left(p_error, 2000), locked_at = null, locked_by = null,
           run_after = now() + make_interval(mins => power(2, j.attempts)::integer)
     where id = j.id;
    return 'queued';
  end if;
  update public.jobs set status = 'failed', error = left(p_error, 2000), locked_at = null where id = j.id;
  return 'failed';
end;
$$;

create function public.cancel_job(p_job_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.jobs set status = 'cancelled'
   where id = p_job_id and owner_id = auth.uid() and status = 'queued';
  if not found then
    raise exception 'Solo se pueden cancelar trabajos en cola' using errcode = 'P0002';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Uso de IA (para no superar la cuota gratuita)
-- -----------------------------------------------------------------------------
create table public.ai_usage (
  id         bigint generated always as identity primary key,
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider   text not null,
  operation  text not null,
  tokens_in  integer not null default 0 check (tokens_in >= 0),
  tokens_out integer not null default 0 check (tokens_out >= 0),
  created_at timestamptz not null default now()
);
create index ai_usage_owner_day_idx on public.ai_usage (owner_id, created_at desc);

create function public.ai_calls_today() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.ai_usage
   where owner_id = auth.uid() and created_at >= date_trunc('day', now());
$$;

-- -----------------------------------------------------------------------------
-- Métricas
-- -----------------------------------------------------------------------------
create table public.post_metrics (
  id                  bigint generated always as identity primary key,
  owner_id            uuid not null references auth.users (id) on delete cascade,
  publication_id      uuid not null references public.publications (id) on delete cascade,
  captured_at         timestamptz not null default now(),
  views               bigint not null default 0 check (views >= 0),
  likes               bigint not null default 0 check (likes >= 0),
  comments            bigint not null default 0 check (comments >= 0),
  avg_view_duration_s numeric(8, 2) check (avg_view_duration_s >= 0),
  is_mock             boolean not null default false
);
create index post_metrics_pub_idx on public.post_metrics (publication_id, captured_at desc);

-- -----------------------------------------------------------------------------
-- RLS y permisos
-- -----------------------------------------------------------------------------
alter table public.jobs         enable row level security;
alter table public.ai_usage     enable row level security;
alter table public.post_metrics enable row level security;

create policy "trabajos: ver los propios" on public.jobs
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "trabajos: encolar los propios" on public.jobs
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.can_edit() and status = 'queued' and attempts = 0);

create policy "uso IA: ver el propio" on public.ai_usage
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "uso IA: registrar el propio" on public.ai_usage
  for insert to authenticated with check (owner_id = (select auth.uid()));

create policy "métricas: ver las propias" on public.post_metrics
  for select to authenticated using (owner_id = (select auth.uid()));

revoke update, delete on public.jobs from authenticated;
revoke update, delete on public.ai_usage from authenticated;
revoke insert, update, delete on public.post_metrics from authenticated;

revoke execute on function public.claim_jobs(text, integer) from public, anon, authenticated;
revoke execute on function public.finish_job(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.fail_job(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.claim_jobs(text, integer) to service_role;
grant execute on function public.finish_job(uuid, jsonb) to service_role;
grant execute on function public.fail_job(uuid, text, boolean) to service_role;
revoke execute on function public.cancel_job(uuid) from public, anon;
grant execute on function public.cancel_job(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Almacenamiento: bucket privado "media", una carpeta por usuario, sin sobrescritura.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 52428800,
        array['video/mp4', 'video/webm', 'video/quicktime', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "media: leer lo propio" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: subir a la carpeta propia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text
              and public.can_edit());
create policy "media: borrar lo propio" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text
         and public.can_edit());
-- Sin política UPDATE: un archivo subido no se puede sobrescribir (las versiones son inmutables).

-- -----------------------------------------------------------------------------
-- Endurecimiento general: el rol anónimo no accede a ninguna tabla de la app.
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
revoke execute on all functions in schema public from anon;
alter default privileges in schema public revoke execute on functions from anon;
