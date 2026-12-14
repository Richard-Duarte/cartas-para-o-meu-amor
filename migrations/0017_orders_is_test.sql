-- Marca pedido de teste sem mudar valor, método, usuário ou carta.
-- A coluna nova nasce false. Os updates abaixo só escrevem is_test.

alter table orders add column if not exists is_test boolean not null default false;

-- O pagamento de R$ 1,00 de 31/10/2026 (horário de Brasília).
update orders
set is_test = true
where is_test = false
  and total_brl = 1
  and created_at >= timestamptz '2026-10-31 00:00:00-03'
  and created_at < timestamptz '2026-11-01 00:00:00-03';

-- Envio pelo atalho de teste (method = bypass). O total continua o que já era.
update orders
set is_test = true
where is_test = false
  and method = 'bypass';
