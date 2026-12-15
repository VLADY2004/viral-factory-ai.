-- Pruebas de las garantías de publicación segura. Ejecutar con: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

-- ---------------------------------------------------------------------------
-- Preparación (como superusuario)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, instance_id, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'beto@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

insert into public.content_items (id, owner_id, title)
values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Vídeo de Ana');

insert into public.asset_versions (id, owner_id, content_item_id, storage_path, sha256, mime_type, size_bytes, width, height, duration_s)
values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111/v1.mp4', repeat('a', 64), 'video/mp4', 1000, 1080, 1920, 30),
  ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111/v2.mp4', repeat('b', 64), 'video/mp4', 1000, 1080, 1920, 30);

-- Solo la versión 1 supera el control de calidad.
insert into public.qc_reports (owner_id, asset_version_id, checks, passed)
values ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000001', '[]', true);

insert into public.social_accounts (id, owner_id, platform, external_account_id, display_name, status)
values ('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'youtube', 'UC_demo', 'Canal demo', 'mock');

select is((select version from public.asset_versions where id = 'bbbbbbbb-0000-0000-0000-000000000002'), 2,
  'las versiones se numeran automáticamente');

-- ---------------------------------------------------------------------------
-- Aislamiento entre usuarios (RLS)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*)::int from public.content_items), 0, 'Beto no ve el contenido de Ana');
select throws_ok(
  $$insert into public.content_items (owner_id, title) values ('11111111-1111-1111-1111-111111111111', 'intruso')$$,
  '42501', null, 'Beto no puede crear contenido a nombre de Ana');
select throws_ok(
  $$select public.approve_publication('dddddddd-0000-0000-0000-000000000001', repeat('0', 64))$$,
  'P0002', null, 'Beto no puede aprobar destinos de Ana');

-- ---------------------------------------------------------------------------
-- Destinos y aprobación (como Ana)
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is((select count(*)::int from public.content_items), 1, 'Ana ve su contenido');

select throws_ok(
  $$insert into public.publication_targets (content_item_id, asset_version_id, platform, social_account_id, title, status)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'youtube',
            'cccccccc-0000-0000-0000-000000000001', 'Sin QC', 'awaiting_approval')$$,
  '23514', null, 'no se puede pedir aprobación de una versión sin control de calidad');

select throws_ok(
  $$insert into public.publication_targets (content_item_id, asset_version_id, platform, social_account_id, title, status)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'youtube',
            'cccccccc-0000-0000-0000-000000000001', 'Atajo', 'approved')$$,
  '42501', null, 'el cliente no puede crear un destino ya aprobado');

insert into public.publication_targets (id, content_item_id, asset_version_id, platform, social_account_id, title, caption, tags, status)
values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
        'youtube', 'cccccccc-0000-0000-0000-000000000001', 'Mi primer short', 'Texto original', array['#IA', 'viral'],
        'awaiting_approval');

select matches((select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'),
  '^[0-9a-f]{64}$', 'el destino tiene una huella SHA-256');

select throws_ok(
  $$update public.publication_targets set status = 'approved' where id = 'dddddddd-0000-0000-0000-000000000001'$$,
  '42501', null, 'el cliente no puede marcar un destino como aprobado sin la función de aprobación');

select throws_ok(
  $$select public.approve_publication('dddddddd-0000-0000-0000-000000000001', repeat('0', 64))$$,
  '40001', null, 'aprobar con una huella antigua falla');

select lives_ok(
  $$select public.approve_publication('dddddddd-0000-0000-0000-000000000001',
      (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'))$$,
  'aprobar con la huella vigente funciona');

select is((select status from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'), 'approved',
  'el destino queda aprobado');

-- Cambios que NO alteran el contenido aprobado (espacios, '#', orden de etiquetas) no invalidan.
update public.publication_targets set caption = '  Texto original  ', tags = array['viral', 'IA', ' #IA ']
 where id = 'dddddddd-0000-0000-0000-000000000001';
select is((select status::text from public.approvals where publication_target_id = 'dddddddd-0000-0000-0000-000000000001'),
  'granted', 'normalizar espacios y orden de etiquetas no invalida la aprobación');

-- Cambiar el caption invalida la aprobación.
update public.publication_targets set caption = 'Texto cambiado' where id = 'dddddddd-0000-0000-0000-000000000001';
select is((select status::text from public.approvals where publication_target_id = 'dddddddd-0000-0000-0000-000000000001'),
  'revoked', 'cambiar el caption revoca la aprobación');
select is((select status from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'),
  'awaiting_approval', 'y el destino vuelve a pendiente de aprobación');

-- Cambiar la fecha también la invalida.
select public.approve_publication('dddddddd-0000-0000-0000-000000000001',
  (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'));
update public.publication_targets set scheduled_at = now() + interval '2 days' where id = 'dddddddd-0000-0000-0000-000000000001';
select is((select count(*)::int from public.approvals
            where publication_target_id = 'dddddddd-0000-0000-0000-000000000001' and status = 'granted'),
  0, 'cambiar la fecha revoca la aprobación');

-- Cambiar la versión del archivo (aunque ambas tengan QC) también.
update public.publication_targets set scheduled_at = null where id = 'dddddddd-0000-0000-0000-000000000001';
select public.approve_publication('dddddddd-0000-0000-0000-000000000001',
  (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'));

select throws_ok(
  $$update public.approvals set fingerprint = repeat('f', 64)$$,
  '42501', null, 'el cliente no puede modificar aprobaciones');

select throws_ok(
  $$select public.start_publication('dddddddd-0000-0000-0000-000000000001', 'cliente')$$,
  '42501', null, 'el cliente no puede iniciar publicaciones directamente');

-- ---------------------------------------------------------------------------
-- Publicación (como el servidor, service_role)
-- ---------------------------------------------------------------------------
reset role;
set local role service_role;

select is((public.start_publication('dddddddd-0000-0000-0000-000000000001', 'test') ->> 'ok')::boolean, true,
  'con aprobación vigente se puede publicar');
select is((select count(*)::int from public.approvals
            where publication_target_id = 'dddddddd-0000-0000-0000-000000000001' and status = 'consumed'),
  1, 'la aprobación se consume (un solo uso)');
select is(public.start_publication('dddddddd-0000-0000-0000-000000000001', 'test') ->> 'reason', 'not_approved',
  'no se puede volver a publicar con la misma aprobación');

select is((public.complete_publication(
            (select id from public.publications where publication_target_id = 'dddddddd-0000-0000-0000-000000000001'),
            'mock_123') ->> 'ok')::boolean, true, 'la publicación se completa');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$update public.publication_targets set caption = 'Edición tardía' where id = 'dddddddd-0000-0000-0000-000000000001'$$,
  '42501', null, 'no se puede editar un destino ya publicado');

-- Un segundo destino idéntico (misma versión, plataforma y cuenta) se bloquea como duplicado.
insert into public.publication_targets (id, content_item_id, asset_version_id, platform, social_account_id, title, status)
values ('dddddddd-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
        'youtube', 'cccccccc-0000-0000-0000-000000000001', 'Copia', 'awaiting_approval');
select public.approve_publication('dddddddd-0000-0000-0000-000000000002',
  (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000002'));

reset role;
set local role service_role;
select is(public.start_publication('dddddddd-0000-0000-0000-000000000002', 'test') ->> 'reason', 'duplicate',
  'se impide publicar dos veces la misma versión en la misma cuenta');
select is((select status::text from public.approvals where publication_target_id = 'dddddddd-0000-0000-0000-000000000002'),
  'granted', 'un rechazo por duplicado no consume la aprobación');

-- Aprobación caducada.
reset role;
alter table public.approvals disable trigger approvals_guard;
update public.approvals set expires_at = now() - interval '1 minute'
 where publication_target_id = 'dddddddd-0000-0000-0000-000000000002';
alter table public.approvals enable trigger approvals_guard;
set local role service_role;
select is(public.start_publication('dddddddd-0000-0000-0000-000000000002', 'test') ->> 'reason', 'approval_expired',
  'una aprobación caducada no sirve para publicar');
select is((select status::text from public.approvals where publication_target_id = 'dddddddd-0000-0000-0000-000000000002'),
  'expired', 'y queda marcada como caducada');

-- ---------------------------------------------------------------------------
-- Auditoría, inmutabilidad y modo gratuito
-- ---------------------------------------------------------------------------
reset role;
select ok((select count(*) from public.audit_log where action = 'approval.granted') >= 1,
  'las aprobaciones quedan auditadas');
select ok((select count(*) from public.audit_log where action = 'approval.auto_revoked') >= 1,
  'las revocaciones automáticas quedan auditadas');
select throws_ok($$delete from public.audit_log$$, '42501', null, 'la auditoría no se puede borrar');
select throws_ok(
  $$update public.asset_versions set sha256 = repeat('c', 64) where id = 'bbbbbbbb-0000-0000-0000-000000000001'$$,
  '42501', null, 'las versiones de archivo son inmutables');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok(
  $$insert into public.provider_configs (kind, provider, is_paid, status) values ('video', 'proveedor-de-pago', true, 'active')$$,
  '42501', null, 'el modo gratuito bloquea activar proveedores de pago');
select throws_ok(
  $$insert into public.jobs (type, is_paid, idempotency_key) values ('demo', true, 'pago-1')$$,
  '42501', null, 'el modo gratuito bloquea trabajos de pago');
select throws_ok(
  $$update public.content_items set status = 'ready' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$,
  '23514', null, 'no se puede saltar de idea a lista');

-- Rol de solo lectura.
reset role;
update public.profiles set role = 'viewer' where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_ok(
  $$insert into public.content_items (title) values ('No debería')$$,
  '42501', null, 'el rol lector no puede crear contenido');

-- Rol anónimo.
reset role;
set local role anon;
select throws_ok($$select * from public.content_items$$, '42501', null, 'el rol anónimo no accede a las tablas');

select * from finish();
rollback;
