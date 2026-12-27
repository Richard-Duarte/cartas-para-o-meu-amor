-- Música da carta, vídeo de fotos (montagem), recado de voz e carrossel.
alter table letters add column if not exists music_json text;
alter table letters add column if not exists montage_json text;

-- Fotos e áudios enviados. Sem carta (letter_ids vazio) = rascunho: some sozinho depois de alguns dias.
create table if not exists letter_media (
  id text primary key,
  user_id text not null,
  letter_ids text[] not null default '{}',
  kind text not null,
  mime text not null,
  size integer not null,
  bytes bytea,
  created_at timestamptz not null default now()
);
create index if not exists letter_media_user on letter_media (user_id, created_at);
create index if not exists letter_media_letters on letter_media using gin (letter_ids);
