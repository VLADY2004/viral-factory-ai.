-- Permisos de la API: iguales en local y en la nube (que ya no los concede automáticamente).
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select is(
  (select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and not has_table_privilege('authenticated', c.oid, 'select')),
  0, 'el usuario con sesión puede leer (con RLS) todas las tablas');
select is(
  (select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and not has_table_privilege('service_role', c.oid, 'select')),
  0, 'el servidor (service_role) puede leer todas las tablas');
select is(
  (select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, 'select')
       or has_table_privilege('anon', c.oid, 'insert'))),
  0, 'un visitante sin sesión no tiene ningún permiso');
select is(
  (select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and has_table_privilege('authenticated', c.oid, 'truncate')),
  0, 'nadie desde la API puede vaciar tablas (TRUNCATE se salta la RLS)');
select ok(
  has_table_privilege('authenticated', 'public.trends', 'insert') and has_table_privilege('authenticated', 'public.trends', 'update'),
  'el usuario puede guardar y actualizar tendencias (upsert)');

-- Las tablas nuevas no reciben permisos solas: cada migración debe concederlos (como en la nube).
create table public.tmp_sin_permisos (id int);
select ok(not has_table_privilege('authenticated', 'public.tmp_sin_permisos', 'select'),
  'una tabla nueva no da permisos automáticos (local se comporta como la nube)');

select * from finish();
rollback;
