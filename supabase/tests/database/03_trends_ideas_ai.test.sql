-- Fase 3: límite diario de IA en la base de datos, uso de IA solo vía funciones y tendencias sin duplicados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, instance_id, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'beto@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'vera@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
update public.profiles set role = 'viewer' where id = '33333333-3333-3333-3333-333333333333';
update public.settings set daily_ai_limit = 2 where owner_id = '11111111-1111-1111-1111-111111111111';

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- El cliente no puede registrar ni manipular el uso de IA directamente.
select throws_ok(
  $$insert into public.ai_usage (provider, operation) values ('gemini', 'ideas')$$,
  '42501', null, 'el cliente no puede insertar en ai_usage (no puede saltarse el límite)');
select throws_ok(
  $$delete from public.ai_usage$$, '42501', null, 'el cliente no puede borrar su historial de uso para reiniciar el límite');

-- Reserva atómica con límite diario.
select ok(public.reserve_ai_call('gemini', 'ideas') > 0, 'primera llamada reservada');
select ok(public.reserve_ai_call('gemini', 'script') > 0, 'segunda llamada reservada');
select throws_ok(
  $$select public.reserve_ai_call('gemini', 'copy')$$,
  'P0001', null, 'la tercera llamada supera el límite diario (2) y se rechaza');
select is(public.ai_calls_today(), 2, 'el contador de hoy refleja las llamadas reservadas');
select throws_ok(
  $$select public.reserve_ai_call('openai', 'ideas')$$,
  '22023', null, 'solo se aceptan proveedores gratuitos conocidos');

-- finish_ai_call solo marca llamadas propias y una sola vez.
select lives_ok(
  $$select public.finish_ai_call((select max(id) from public.ai_usage), true, 10, 20)$$, 'marcar una llamada como completada');
select is((select status from public.ai_usage order by id desc limit 1), 'ok', 'la llamada queda en estado ok');

-- Otro usuario no ve el uso de Ana ni puede cerrar sus llamadas.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.ai_usage), 0, 'Beto no ve el uso de IA de Ana');

-- Un lector (viewer) no puede usar la IA.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_ok($$select public.reserve_ai_call('gemini', 'ideas')$$, '42501', null, 'un lector no puede usar la IA');

-- Tendencias: un mismo vídeo solo una vez por región; upsert actualiza las cifras.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into public.trends (source, region, title, external_id, views) values ('youtube', 'MX', 'Vídeo', 'abc', 10);
insert into public.trends (source, region, title, external_id, views) values ('youtube', 'MX', 'Vídeo', 'abc', 99)
  on conflict (owner_id, source, region, external_id) do update set views = excluded.views;
select is((select views from public.trends where external_id = 'abc')::int, 99, 'el upsert de tendencias actualiza sin duplicar');
select throws_ok(
  $$insert into public.trends (source, region, title, thumbnail_url) values ('youtube', 'MX', 'X', 'https://evil.example/x.jpg')$$,
  '23514', null, 'solo se aceptan miniaturas del CDN de YouTube');

select * from finish();
rollback;
