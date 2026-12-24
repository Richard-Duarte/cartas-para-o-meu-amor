-- Gato frajola e Spitz Alemão no catálogo + ritmo real de viagem dos mensageiros.
-- Nenhuma carta muda: `letters.depart_at` / `arrive_at` já gravados continuam iguais. Vale para cartas novas.
insert into messengers_catalog (id, name, tagline, flavor, speed_kmh, price_brl, photo_src, preview_src, map_src, arrive_src, token, sort_order) values
  ('dog', 'Spitz Alemão', 'Pequeno, peludo, apressado.', 'Leva a carta na boca e o rabo não para um segundo.', 5, 8.90, '/messengers/previews/dog.jpg', '/messengers/previews/dog.mp4', '/messengers/dog.webp', '/messengers/dog-arrive.webp', 'dog', 6),
  ('cat', 'Gato frajola', 'Vem quando quer. E veio.', 'Pisa macio, com a carta nas costas e o sino no pescoço.', 4, 7.90, '/messengers/previews/cat.jpg', '/messengers/previews/cat.mp4', '/messengers/cat.webp', '/messengers/cat-arrive.webp', 'cat', 7)
on conflict (id) do nothing;

-- Só troca quem ainda está com a velocidade original (ajuste feito no painel é respeitado).
update messengers_catalog set speed_kmh = 850 where id = 'plane' and speed_kmh = 750;
update messengers_catalog set speed_kmh = 80 where id = 'pigeon' and speed_kmh = 70;
update messengers_catalog set speed_kmh = 63 where id = 'swan' and speed_kmh = 32;
update messengers_catalog set speed_kmh = 20 where id = 'horse' and speed_kmh = 28;
update messengers_catalog set speed_kmh = 6 where id = 'donkey' and speed_kmh = 8;
update messengers_catalog set speed_kmh = 0.3 where id = 'turtle' and speed_kmh between 1.1 and 1.3;
update messengers_catalog set sort_order = 8 where id = 'donkey' and sort_order = 6;
update messengers_catalog set sort_order = 9 where id = 'turtle' and sort_order = 7;
