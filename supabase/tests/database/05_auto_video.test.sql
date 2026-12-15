-- Vídeo automático: versiones con origen 'auto' y subtítulos generados desde el guion ('tts').
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email, instance_id, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
insert into public.content_items (id, owner_id, title, status) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Vídeo de Ana', 'editing');

create function pg_temp.reg(p_source text, p_caption jsonb) returns jsonb
language sql as $$
  select public.register_asset_version(
    '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/' || gen_random_uuid() || '.webm',
    repeat('b', 64), 'video/webm', 1000, 9, 720, 1280, 'vp9', 'opus', p_source, null,
    '{"v":1,"kind":"auto"}'::jsonb, '[]'::jsonb, true, 'test', p_caption);
$$;

select lives_ok(
  $$select pg_temp.reg('auto', '{"language":"es","source":"tts","edited":false,"segments":[{"start":0,"end":1,"text":"Hola"}]}')$$,
  'el servidor registra una versión automática con subtítulos del guion');
select is(
  (select source from public.asset_versions where content_item_id = 'aaaaaaaa-0000-0000-0000-000000000001' limit 1),
  'auto', 'la versión queda marcada como automática');
select is(
  (select source from public.captions limit 1), 'tts', 'los subtítulos quedan marcados como generados desde el guion');
select is(
  (select after->>'source' from public.audit_log where action = 'register_version' order by created_at desc limit 1),
  'auto', 'la auditoría registra el origen automático');
select throws_ok(
  $$select pg_temp.reg('magia', null)$$, '23514', null, 'un origen desconocido se rechaza');
select throws_ok(
  $$select pg_temp.reg('auto', '{"language":"es","source":"inventado","edited":false,"segments":[]}')$$,
  '23514', null, 'un origen de subtítulos desconocido se rechaza');

select * from finish();
rollback;
