-- Fase 4: publicación manual registrada, comentario fijado en la huella y radar.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email, instance_id, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'beto@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

insert into public.content_items (id, owner_id, title, status)
values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Vídeo de Ana', 'ready');
insert into public.asset_versions (id, owner_id, content_item_id, storage_path, sha256, mime_type, size_bytes, width, height, duration_s)
values ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
        '11111111-1111-1111-1111-111111111111/v1.mp4', repeat('a', 64), 'video/mp4', 1000, 1080, 1920, 30);
insert into public.qc_reports (owner_id, asset_version_id, checks, passed)
values ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000001', '[]', true);
insert into public.social_accounts (id, owner_id, platform, external_account_id, display_name, status) values
  ('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'tiktok', 'manual-tiktok', 'Mi TikTok', 'manual'),
  ('cccccccc-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'youtube', 'mock-yt', 'Prueba', 'mock'),
  ('cccccccc-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'youtube', 'manual-yt', 'Mi canal', 'manual');

-- Huella: sin comentario es idéntica a la v1; con comentario cambia.
select is(
  public.publication_fingerprint(repeat('a', 64), 'tiktok', 'cccccccc-0000-0000-0000-000000000001', 't', 'c', '{}', 'public', null, ''),
  public.publication_fingerprint(repeat('a', 64), 'tiktok', 'cccccccc-0000-0000-0000-000000000001', 't', 'c', '{}', 'public', null),
  'sin comentario fijado la huella es la misma que la v1');
select isnt(
  public.publication_fingerprint(repeat('a', 64), 'tiktok', 'cccccccc-0000-0000-0000-000000000001', 't', 'c', '{}', 'public', null, 'Hola'),
  public.publication_fingerprint(repeat('a', 64), 'tiktok', 'cccccccc-0000-0000-0000-000000000001', 't', 'c', '{}', 'public', null),
  'el comentario fijado forma parte de la huella');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$insert into public.publication_targets (content_item_id, asset_version_id, platform, social_account_id, title, caption, tags)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'tiktok',
            'cccccccc-0000-0000-0000-000000000001', 'Largo', repeat('x', 2190), array['viral', 'humor'])$$,
  '23514', null, 'TikTok: descripción + hashtags de más de 2200 caracteres se rechaza');

insert into public.publication_targets (id, content_item_id, asset_version_id, platform, social_account_id, title, caption, tags, privacy, pinned_comment, status)
values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
        'tiktok', 'cccccccc-0000-0000-0000-000000000001', 'Casa encantada', 'Nadie duerme aquí', array['miedo'], 'public',
        '¿Tú entrarías?', 'awaiting_approval');

select throws_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000001', 'https://www.tiktok.com/@ana/video/1')$$,
  '55000', null, 'no se puede registrar sin aprobación');

select lives_ok(
  $$select public.approve_publication('dddddddd-0000-0000-0000-000000000001',
      (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'))$$,
  'Ana aprueba el destino manual');
select is((select snapshot->>'pinned_comment' from public.approvals where publication_target_id = 'dddddddd-0000-0000-0000-000000000001'),
  '¿Tú entrarías?', 'la aprobación guarda el comentario fijado que se vio');

-- Cambiar el comentario invalida la aprobación.
update public.publication_targets set pinned_comment = '¿Entrarías tú?' where id = 'dddddddd-0000-0000-0000-000000000001';
select is((select status from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'),
  'awaiting_approval', 'cambiar el comentario fijado vuelve a pedir aprobación');
select is((select count(*)::int from public.approvals where publication_target_id = 'dddddddd-0000-0000-0000-000000000001' and status = 'granted'),
  0, 'y revoca la aprobación anterior');

select lives_ok(
  $$select public.approve_publication('dddddddd-0000-0000-0000-000000000001',
      (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'))$$,
  'Ana vuelve a aprobar');

-- Enlaces que no son de la red correcta.
select throws_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000001', 'https://www.youtube.com/shorts/abcdefgh')$$,
  '22023', null, 'un enlace de YouTube no sirve para un destino de TikTok');
select throws_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000001', 'http://www.tiktok.com/@ana/video/1')$$,
  '22023', null, 'solo se aceptan enlaces https');
select throws_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000001', 'https://tiktok.com.evil.example/x')$$,
  '22023', null, 'no se acepta un dominio que solo se parece');

select lives_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000001', 'https://www.tiktok.com/@ana/video/7312345678901234567')$$,
  'Ana registra «Ya lo publiqué» con el enlace');
select is((select status from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000001'),
  'published', 'el destino queda publicado');
select is((select count(*)::int from public.approvals where publication_target_id = 'dddddddd-0000-0000-0000-000000000001' and status = 'consumed'),
  1, 'la aprobación se consume');
select is((select worker from public.publications where publication_target_id = 'dddddddd-0000-0000-0000-000000000001'),
  'manual', 'la publicación queda marcada como manual');
select is((select status from public.content_items where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'published', 'la pieza pasa a publicada');
select throws_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000001', 'https://www.tiktok.com/@ana/video/2')$$,
  '23505', null, 'no se puede registrar dos veces');

-- Un segundo destino con la misma versión, plataforma y cuenta queda bloqueado como duplicado.
insert into public.publication_targets (id, content_item_id, asset_version_id, platform, social_account_id, title, status)
values ('dddddddd-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
        'tiktok', 'cccccccc-0000-0000-0000-000000000001', 'Otra vez', 'awaiting_approval');
select public.approve_publication('dddddddd-0000-0000-0000-000000000002',
  (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000002'));
select throws_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000002', 'https://www.tiktok.com/@ana/video/3')$$,
  '23505', null, 'el mismo vídeo en la misma cuenta no se registra dos veces');

-- Una cuenta simulada no admite registro manual.
insert into public.publication_targets (id, content_item_id, asset_version_id, platform, social_account_id, title, status)
values ('dddddddd-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
        'youtube', 'cccccccc-0000-0000-0000-000000000002', 'Simulado', 'awaiting_approval');
select public.approve_publication('dddddddd-0000-0000-0000-000000000003',
  (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000003'));
select throws_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000003', 'https://youtu.be/abcdefghijk')$$,
  '55000', null, 'una cuenta que no es manual no admite «Ya lo publiqué»');

-- Fecha aprobada en el futuro: no se puede registrar antes de tiempo.
insert into public.publication_targets (id, content_item_id, asset_version_id, platform, social_account_id, title, scheduled_at, status)
values ('dddddddd-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
        'youtube', 'cccccccc-0000-0000-0000-000000000003', 'Mañana', now() + interval '1 day', 'awaiting_approval');
select public.approve_publication('dddddddd-0000-0000-0000-000000000004',
  (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000004'));
select throws_ok(
  $$select public.register_manual_publication('dddddddd-0000-0000-0000-000000000004', 'https://www.youtube.com/shorts/abcdefghijk')$$,
  '22007', null, 'no se registra antes de la fecha aprobada');

-- El publicador automático nunca toca una cuenta manual.
reset role;
select is((public.start_publication('dddddddd-0000-0000-0000-000000000004', 'test'))->>'reason',
  'too_early', 'start_publication respeta la fecha');
update public.publication_targets set scheduled_at = null where id = 'dddddddd-0000-0000-0000-000000000004';
-- (el cambio de fecha revocó la aprobación; se aprueba de nuevo como Ana)
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.approve_publication('dddddddd-0000-0000-0000-000000000004',
  (select fingerprint from public.publication_targets where id = 'dddddddd-0000-0000-0000-000000000004'));
reset role;
select is((public.start_publication('dddddddd-0000-0000-0000-000000000004', 'test'))->>'reason',
  'account_unavailable', 'el publicador automático rechaza las cuentas manuales');

-- Radar: sugerencias aisladas por usuario y reserva de IA solo para el servidor.
insert into public.suggestions (owner_id, title, hook) values ('11111111-1111-1111-1111-111111111111', 'Idea de Ana', '¿Sabías…?');
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.suggestions), 0, 'Beto no ve las sugerencias de Ana');
select throws_ok(
  $$select public.reserve_ai_call_for('11111111-1111-1111-1111-111111111111', 'gemini', 'radar')$$,
  '42501', null, 'un usuario no puede gastar IA a nombre de otro');

select * from finish();
rollback;
