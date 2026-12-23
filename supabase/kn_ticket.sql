-- KILLA NEWS: ticket di assistenza (dalla versione 2.4.0).
-- L'utente apre un ticket dal programma (nome o soprannome, dove ha trovato il problema, descrizione)
-- e riceve un codice segreto che resta solo sul suo PC. Qui ne salviamo solo l'impronta (sha256).
-- L'assistenza risponde da KILLA NEWS con il codice amministratore (segreto ASSISTENZA_CODICE).
create table if not exists public.kn_ticket (
  id bigint generated always as identity primary key,
  creato_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  nome text not null check (char_length(nome) between 1 and 60),
  dove text not null check (char_length(dove) between 1 and 80),
  stato text not null default 'nuovo' check (stato in ('nuovo', 'risposto', 'chiuso')),
  versione text not null default '' check (char_length(versione) <= 20),
  info_tecniche text not null default '' check (char_length(info_tecniche) <= 4000),
  segreto_hash text not null check (char_length(segreto_hash) = 64)
);
create index if not exists kn_ticket_stato on public.kn_ticket (stato, aggiornato_il desc);

create table if not exists public.kn_ticket_msg (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.kn_ticket (id) on delete cascade,
  autore text not null check (autore in ('utente', 'assistenza')),
  testo text not null check (char_length(testo) between 1 and 4000),
  creato_il timestamptz not null default now()
);
create index if not exists kn_ticket_msg_ticket on public.kn_ticket_msg (ticket_id, id);

-- Solo la funzione killa-news-ticket (chiave di servizio) legge e scrive: nessuna policy pubblica.
alter table public.kn_ticket enable row level security;
alter table public.kn_ticket_msg enable row level security;
grant select, insert, update on public.kn_ticket to service_role;
grant select, insert, update on public.kn_ticket_msg to service_role;
