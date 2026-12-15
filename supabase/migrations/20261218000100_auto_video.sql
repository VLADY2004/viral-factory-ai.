-- Vídeo automático: versiones montadas en el dispositivo a partir de vídeos de archivo con licencia
-- libre (Pixabay) y voz sintética (Piper). Pasan por el mismo registro del servidor, QC y aprobación.

alter table public.asset_versions drop constraint asset_versions_source_check;
alter table public.asset_versions add constraint asset_versions_source_check
  check (source in ('upload', 'editor', 'seed', 'auto'));
comment on column public.asset_versions.source is
  'upload: subido tal cual; editor: editado en el dispositivo; auto: montado con vídeos de archivo y voz sintética; seed: demo.';

-- Los subtítulos del vídeo automático salen del propio guion leído por la voz sintética.
alter table public.captions drop constraint captions_source_check;
alter table public.captions add constraint captions_source_check
  check (source in ('whisper', 'manual', 'tts'));
