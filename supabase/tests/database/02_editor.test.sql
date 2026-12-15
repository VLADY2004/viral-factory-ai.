-- Fase 2: registro de versiones solo desde el servidor, subtítulos y versiones editadas.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, instance_id, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'beto@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'vera@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
update public.profiles set role = 'viewer' where id = '33333333-3333-3333-3333-333333333333';

insert into public.content_items (id, owner_id, title, status) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Vídeo de Ana', 'editing'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Otro vídeo de Ana', 'editing'),
  ('aaaaaaaa-0000-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', 'Vídeo de Vera', 'editing');

-- Función auxiliar para no repetir los 18 argumentos.
create function pg_temp.reg(p_actor uuid, p_item uuid, p_path text, p_parent uuid default null,
                            p_caption jsonb default null) returns jsonb
language sql as $$
  select public.register_asset_version(
    p_actor, p_item, p_path, repeat('a', 64), 'video/mp4', 1000, 10, 1080, 1920, 'avc', 'aac',
    case when p_parent is null then 'upload' else 'editor' end, p_parent,
    case when p_parent is null then null else '{"v":1}'::jsonb end,
    '[]'::jsonb, true, 'test', p_caption);
$$;

-- ---------------------------------------------------------------------------
-- El cliente ya no puede crear versiones ni informes de calidad
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$insert into public.asset_versions (content_item_id, storage_path, sha256, mime_type, size_bytes)
    values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111/x.mp4', repeat('a', 64), 'video/mp4', 1)$$,
  '42501', null, 'el cliente no puede insertar versiones directamente');
select throws_ok(
  $$insert into public.qc_reports (asset_version_id, checks, passed) values (gen_random_uuid(), '[]', true)$$,
  '42501', null, 'el cliente no puede escribir informes de calidad (no puede marcarse el QC como superado)');
select throws_ok(
  $$select public.register_asset_version(null, null, null, null, null, null, null, null, null, null, null,
      null, null, null, null, null, null)$$,
  '42501', 'permission denied for function register_asset_version',
  'el cliente no puede llamar a register_asset_version');

-- ---------------------------------------------------------------------------
-- Registro desde el servidor
-- ---------------------------------------------------------------------------
reset role;
set local role service_role;

select is(
  (pg_temp.reg('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
     '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/v1.mp4') ->> 'version')::int,
  1, 'el servidor registra la versión 1');

select is((select status::text from public.content_items where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'qc',
  'registrar una versión pasa la pieza de edición a control de calidad');
select is((select metadata_source from public.asset_versions
            where storage_path like '%/v1.mp4'), 'server', 'los metadatos constan como medidos por el servidor');
select is((select count(*)::int from public.qc_reports q join public.asset_versions v on v.id = q.asset_version_id
            where v.storage_path like '%/v1.mp4'), 1, 'se guarda el informe de calidad en la misma transacción');
select is((select count(*)::int from public.audit_log where action = 'register_version'
            and actor_id = '11111111-1111-1111-1111-111111111111'), 1, 'queda registrado en auditoría con el autor');

-- Versión editada con subtítulos, derivada de la v1.
select is(
  (pg_temp.reg('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
     '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/v2.mp4',
     (select id from public.asset_versions where storage_path like '%/v1.mp4'),
     '{"language":"es","source":"whisper","edited":true,"segments":[{"start":0,"end":1.5,"text":"Hola"}]}') ->> 'version')::int,
  2, 'se registra una versión editada con subtítulos');
select is((select parent_version_id from public.asset_versions where storage_path like '%/v2.mp4'),
  (select id from public.asset_versions where storage_path like '%/v1.mp4'), 'la versión editada recuerda su origen');
select is((select c.segments -> 0 ->> 'text' from public.captions c join public.asset_versions v on v.id = c.asset_version_id
            where v.storage_path like '%/v2.mp4'), 'Hola', 'los subtítulos quedan asociados a la versión exacta');

select throws_ok(
  $$select pg_temp.reg('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001',
      '22222222-2222-2222-2222-222222222222/aaaaaaaa-0000-0000-0000-000000000001/x.mp4')$$,
  '42501', null, 'no se puede registrar una versión en la pieza de otro usuario');
select throws_ok(
  $$select pg_temp.reg('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
      '11111111-1111-1111-1111-111111111111/otra-cosa/x.mp4')$$,
  '23514', null, 'la ruta del archivo debe estar dentro de la carpeta de la pieza');
select throws_ok(
  $$select pg_temp.reg('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
      '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/x.mp4',
      (select id from public.asset_versions where storage_path like '%/v1.mp4'))$$,
  '23514', null, 'la versión de origen debe ser de la misma pieza');
select throws_ok(
  $$select pg_temp.reg('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000003',
      '33333333-3333-3333-3333-333333333333/aaaaaaaa-0000-0000-0000-000000000003/x.mp4')$$,
  '42501', null, 'un usuario de solo lectura no puede registrar versiones');

-- ---------------------------------------------------------------------------
-- Subtítulos: privados e inmutables
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.captions), 0, 'Beto no ve los subtítulos de Ana');

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok(
  $$update public.captions set segments = '[]'$$,
  '42501', null, 'los subtítulos de una versión no se pueden modificar');

select * from finish();
rollback;
