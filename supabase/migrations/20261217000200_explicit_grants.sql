-- Permisos explícitos sobre las tablas.
--
-- Los proyectos nuevos de Supabase en la nube ya no conceden automáticamente SELECT/INSERT/UPDATE/DELETE
-- a los roles de la API sobre las tablas nuevas (la CLI local sí lo hacía). Sin estos permisos, la app
-- desplegada no podía leer ni escribir nada aunque las políticas RLS fueran correctas.
--
-- Aquí se conceden de forma explícita exactamente los permisos que ya estaban probados en local
-- (las restricciones de migraciones anteriores se respetan: p. ej. el cliente no inserta versiones,
-- informes de QC, aprobaciones, publicaciones ni uso de IA). La RLS sigue decidiendo QUÉ filas.

grant usage, select on sequence public.ai_usage_id_seq to authenticated;
grant usage, select on sequence public.ai_usage_id_seq to service_role;
grant select on public.ai_usage to authenticated;
grant select, insert, update, delete on public.ai_usage to service_role;
grant select on public.approvals to authenticated;
grant select, insert, update, delete on public.approvals to service_role;
grant select, update, delete on public.asset_versions to authenticated;
grant select, insert, update, delete on public.asset_versions to service_role;
grant usage, select on sequence public.audit_log_id_seq to authenticated;
grant usage, select on sequence public.audit_log_id_seq to service_role;
grant select on public.audit_log to authenticated;
grant select, insert, update, delete on public.audit_log to service_role;
grant select on public.captions to authenticated;
grant select, insert, update, delete on public.captions to service_role;
grant select, insert, update, delete on public.content_items to authenticated;
grant select, insert, update, delete on public.content_items to service_role;
grant select, insert, update, delete on public.ideas to authenticated;
grant select, insert, update, delete on public.ideas to service_role;
grant select, insert on public.jobs to authenticated;
grant select, insert, update, delete on public.jobs to service_role;
grant usage, select on sequence public.post_metrics_id_seq to authenticated;
grant usage, select on sequence public.post_metrics_id_seq to service_role;
grant select on public.post_metrics to authenticated;
grant select, insert, update, delete on public.post_metrics to service_role;
grant select on public.profiles to authenticated;  -- solo puede cambiar su display_name (permiso por columna, fase 0)
grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.provider_configs to authenticated;
grant select, insert, update, delete on public.provider_configs to service_role;
grant select, insert, update, delete on public.publication_targets to authenticated;
grant select, insert, update, delete on public.publication_targets to service_role;
grant select on public.publications to authenticated;
grant select, insert, update, delete on public.publications to service_role;
grant select, update, delete on public.qc_reports to authenticated;
grant select, insert, update, delete on public.qc_reports to service_role;
grant select, update on public.settings to authenticated;
grant select, insert, update, delete on public.settings to service_role;
grant select, delete on public.social_accounts to authenticated;
grant select, insert, update, delete on public.social_accounts to service_role;
grant select, insert, update, delete on public.trends to authenticated;
grant select, insert, update, delete on public.trends to service_role;

-- Endurecimiento: los roles de la API no necesitan vaciar tablas, crear triggers ni referencias.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
revoke all on all tables in schema public from anon;
revoke insert, delete on public.profiles from authenticated;  -- el perfil lo crea un trigger del sistema
revoke update on all sequences in schema public from anon, authenticated, service_role;

-- A partir de ahora, también en local, las tablas nuevas NO reciben permisos automáticos: cada
-- migración debe concederlos explícitamente (así local y nube se comportan igual).
alter default privileges for role postgres in schema public
  revoke select, insert, update, delete, truncate, trigger, references on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke usage, select, update on sequences from anon, authenticated, service_role;
