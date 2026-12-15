-- Fase 3: tendencias de YouTube, ideas y asistente de IA (Gemini gratuito o modo manual).
--
-- La IA solo produce BORRADORES: nunca aprueba ni publica. Todo lo que propone pasa por las mismas
-- reglas de siempre (control de calidad, huella y aprobación humana).

-- -----------------------------------------------------------------------------
-- Tendencias: datos del vídeo para mostrarlos y deduplicar por vídeo y región.
-- -----------------------------------------------------------------------------
alter table public.trends
  add column channel_title text check (char_length(channel_title) <= 200),
  add column thumbnail_url text check (thumbnail_url is null or thumbnail_url ~ '^https://i[0-9]*\.ytimg\.com/'),
  add column duration_s    integer check (duration_s >= 0),
  add column published_at  timestamptz,
  add column likes         bigint check (likes >= 0),
  add column comments      bigint check (comments >= 0),
  add column tags          text[] not null default '{}' check (cardinality(tags) <= 30);

-- Un mismo vídeo solo aparece una vez por región (se actualizan sus cifras al refrescar).
-- Sin WHERE para que sirva de destino a "upsert"; las filas sin external_id no chocan (NULL ≠ NULL).
create unique index trends_unique_video on public.trends (owner_id, source, region, external_id);

-- -----------------------------------------------------------------------------
-- Ideas: hook propuesto, origen y la pieza en la que se convirtió.
-- -----------------------------------------------------------------------------
alter table public.ideas
  add column hook            text check (char_length(hook) <= 300),
  add column source          text not null default 'manual' check (source in ('manual', 'ai')),
  add column content_item_id uuid references public.content_items (id) on delete set null;
-- (La política "ideas: editar lo propio" ya existe desde la fase 1.)

-- -----------------------------------------------------------------------------
-- Uso de IA: el límite diario se aplica en la base de datos.
-- -----------------------------------------------------------------------------
-- El cliente ya no inserta en ai_usage directamente: solo a través de reserve_ai_call(),
-- que comprueba el límite diario de forma atómica (bloqueando la fila de ajustes del usuario).
drop policy "uso IA: registrar el propio" on public.ai_usage;
revoke insert, update, delete on public.ai_usage from authenticated;

alter table public.ai_usage
  add column status text not null default 'reserved' check (status in ('reserved', 'ok', 'error'));

create function public.reserve_ai_call(p_provider text, p_operation text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_limit integer;
  v_used  integer;
  v_id    bigint;
begin
  if v_uid is null or not public.can_edit() then
    raise exception 'No tienes permiso para usar la IA' using errcode = '42501';
  end if;
  if p_provider not in ('gemini', 'mock') or char_length(p_operation) not between 1 and 40 then
    raise exception 'Proveedor u operación no válidos' using errcode = '22023';
  end if;
  -- Bloquea la fila de ajustes: dos peticiones simultáneas no pueden saltarse el límite.
  select daily_ai_limit into v_limit from public.settings where owner_id = v_uid for update;
  select count(*) into v_used from public.ai_usage
   where owner_id = v_uid and created_at >= date_trunc('day', now());
  if v_used >= coalesce(v_limit, 0) then
    raise exception 'Has alcanzado el límite diario de IA (%). Puedes cambiarlo en Configuración o usar el modo manual.', v_limit
      using errcode = 'P0001', hint = 'ai_daily_limit';
  end if;
  insert into public.ai_usage (owner_id, provider, operation) values (v_uid, p_provider, p_operation)
  returning id into v_id;
  return v_id;
end;
$$;

-- Marca el resultado de una llamada reservada (solo las propias y solo una vez).
create function public.finish_ai_call(p_id bigint, p_ok boolean, p_tokens_in integer default 0, p_tokens_out integer default 0)
returns void
language sql security definer set search_path = '' as $$
  update public.ai_usage
     set status = case when p_ok then 'ok' else 'error' end,
         tokens_in = greatest(0, coalesce(p_tokens_in, 0)),
         tokens_out = greatest(0, coalesce(p_tokens_out, 0))
   where id = p_id and owner_id = auth.uid() and status = 'reserved';
$$;

revoke all on function public.reserve_ai_call, public.finish_ai_call from public, anon;
grant execute on function public.reserve_ai_call, public.finish_ai_call to authenticated;

-- El proveedor de IA lo elige el usuario en Configuración (manual o gemini).
-- "mock" solo existe para las pruebas automáticas y la app lo ignora en producción.
