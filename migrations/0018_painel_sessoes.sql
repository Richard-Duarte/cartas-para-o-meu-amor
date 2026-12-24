-- A senha antiga do painel era pública. Quem entrou com ela perde a sessão; os outros entram de novo.
create table if not exists admin_sessions (
  token text primary key,
  created_at timestamptz not null default now()
);
delete from admin_sessions;
