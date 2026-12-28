-- Casella «Leggi in radio» delle notizie del sito
alter table public.news add column if not exists leggi_in_radio boolean not null default true;
