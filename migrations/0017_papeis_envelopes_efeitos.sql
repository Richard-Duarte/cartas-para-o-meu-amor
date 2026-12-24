-- Papéis novos no catálogo + envelope, selo e efeito de abertura gravados em cada carta.
-- Cartas antigas ficam com as colunas vazias: abrem com o envelope creme e o selo de coração.
insert into templates (id, name, tagline, src, font_family, ink, paid, price_brl, sort_order) values
  ('aquarela', 'Aquarela', 'Manchas de cor que secaram bonito.', '/designs/blank-aquarela.svg', 'Cormorant Garamond, serif', 'dark', false, 0.00, 15),
  ('caderno', 'Folha de Caderno', 'Arrancada do caderno, com margem e tudo.', '/designs/blank-caderno.svg', 'Patrick Hand, cursive', 'dark', false, 0.00, 16),
  ('cafe', 'Café da Manhã', 'Xícara, migalha e bom dia.', '/designs/blank-cafe.svg', 'Kalam, cursive', 'dark', true, 1.90, 17),
  ('festa', 'Festa', 'Balão, confete e parabéns para nós.', '/designs/blank-festa.svg', 'Baloo 2, sans-serif', 'dark', true, 1.90, 18),
  ('frajola', 'Gato Frajola', 'Um gato preto e branco vigia cada linha.', '/designs/blank-frajola.svg', 'Quicksand, sans-serif', 'dark', true, 2.90, 19),
  ('girassol', 'Girassóis', 'Tudo aqui vira para você.', '/designs/blank-girassol.svg', 'Satisfy, cursive', 'dark', true, 2.90, 20),
  ('junina', 'Festa Junina', 'Bandeirinha, fogueira e correio elegante.', '/designs/blank-junina.svg', 'Londrina Solid, sans-serif', 'dark', true, 2.90, 21),
  ('cinema', 'Cinema', 'Luz baixa, duas poltronas, um recado.', '/designs/blank-cinema.svg', 'Limelight, serif', 'light', true, 2.90, 22),
  ('vagalumes', 'Vaga-lumes', 'Uma noite acesa em pontinhos.', '/designs/blank-vagalumes.svg', 'Cormorant Garamond, serif', 'light', true, 2.90, 23),
  ('ipe', 'Ipê-rosa', 'Flor de ipê caindo sobre as palavras.', '/designs/blank-ipe.svg', 'Cormorant Garamond, serif', 'dark', true, 3.90, 24),
  ('praia', 'Fim de Tarde na Praia', 'Areia, mar e sol indo embora devagar.', '/designs/blank-praia.svg', 'Caveat, cursive', 'dark', true, 3.90, 25),
  ('cordel', 'Cordel', 'Xilogravura de amor nordestino.', '/designs/blank-cordel.svg', 'Special Elite, monospace', 'dark', true, 3.90, 26),
  ('azulejo', 'Azulejo', 'Moldura azul e branca de casa antiga.', '/designs/blank-azulejo.svg', 'Libre Baskerville, serif', 'dark', true, 3.90, 27),
  ('votos', 'Votos', 'Papel de promessa, para ler de mãos dadas.', '/designs/blank-votos.svg', 'Great Vibes, cursive', 'dark', true, 3.90, 28)
on conflict (id) do nothing;

alter table letters add column if not exists envelope_id text;
alter table letters add column if not exists seal_id text;
alter table letters add column if not exists effect_id text;
