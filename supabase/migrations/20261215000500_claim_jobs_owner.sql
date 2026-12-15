-- =============================================================================
-- Viral Factory Lite · 0500 · claim_jobs por propietario
-- El botón "Procesar cola" de la app solo debe reclamar trabajos del usuario actual.
-- El cron (sin propietario) sigue procesando todos.
-- =============================================================================
drop function public.claim_jobs(text, integer);

create function public.claim_jobs(p_worker text, p_limit integer default 5, p_owner uuid default null)
returns setof public.jobs
language sql security definer set search_path = '' as $$
  update public.jobs j
     set status = 'running', locked_at = now(), locked_by = p_worker, attempts = j.attempts + 1
   where j.id in (
     select id from public.jobs
      where ((status = 'queued' and run_after <= now())
             or (status = 'running' and locked_at < now() - interval '15 minutes'))
        and (p_owner is null or owner_id = p_owner)
      order by run_after
      limit least(greatest(p_limit, 1), 50)
      for update skip locked
   )
  returning j.*;
$$;

revoke execute on function public.claim_jobs(text, integer, uuid) from public, anon, authenticated;
grant execute on function public.claim_jobs(text, integer, uuid) to service_role;
