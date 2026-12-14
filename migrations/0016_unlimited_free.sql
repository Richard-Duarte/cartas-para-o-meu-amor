-- Envios ilimitados gratuitos, por conta. Só o painel admin liga e desliga
-- (adminSetUnlimitedFree). O checkout lê a coluna no servidor.
-- Aditivo: coluna nova, default desligado. Não apaga carta nem pagamento.

alter table profiles add column if not exists unlimited_free boolean not null default false;

-- Contas do dono já nascem ligadas. Roda uma vez (a tabela _migrations não repete).
-- Desligar depois no painel permanece desligado.
update profiles p
set unlimited_free = true
from "user" u
where u.id = p.user_id
  and (
    lower(trim(coalesce(u.email, ''))) in (
      'richard.duarte.silva@gmail.com',
      'contato.cartaparaomeuamor@gmail.com'
    )
    or lower(trim(coalesce(p.email, ''))) in (
      'richard.duarte.silva@gmail.com',
      'contato.cartaparaomeuamor@gmail.com'
    )
    or lower(trim(coalesce(u.name, ''))) in ('richard duarte', 'richard.duarte.silva')
    or lower(trim(coalesce(p.display_name, ''))) in ('richard duarte', 'richard.duarte.silva')
  );
