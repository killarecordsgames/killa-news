-- KILLA NEWS: segnalazioni inviate direttamente dal programma (dalla versione 2.3.0).
-- Nessuna email dell'utente: arrivano solo tipo, testo, versione e, se l'utente lo sceglie,
-- le informazioni tecniche e un contatto facoltativo per ricevere una risposta.
create table if not exists public.kn_segnalazioni (
  id bigint generated always as identity primary key,
  creata_il timestamptz not null default now(),
  tipo text not null check (char_length(tipo) between 1 and 80),
  testo text not null check (char_length(testo) between 3 and 4000),
  info_tecniche text not null default '' check (char_length(info_tecniche) <= 4000),
  contatto text not null default '' check (char_length(contatto) <= 200),
  versione text not null default '' check (char_length(versione) <= 20),
  letta boolean not null default false
);
create index if not exists kn_segnalazioni_data on public.kn_segnalazioni (creata_il desc);

-- Solo la funzione killa-news-segnalazioni (chiave di servizio) può scrivere e leggere:
-- nessuna policy per anon o authenticated, quindi dal programma non si legge nulla.
alter table public.kn_segnalazioni enable row level security;

-- Permessi espliciti per la chiave di servizio (i progetti nuovi non li danno da soli).
grant select, insert, update on public.kn_segnalazioni to service_role;
