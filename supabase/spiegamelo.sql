-- Spiegamelo: conteggio anonimo delle richieste all'IA online (nessun testo salvato)
create table if not exists public.spiegamelo_uso (
  id bigserial primary key,
  ip_hash text not null,
  creato timestamptz not null default now()
);
create index if not exists spiegamelo_uso_ip_idx on public.spiegamelo_uso (ip_hash, creato desc);
alter table public.spiegamelo_uso enable row level security;
-- nessuna policy: solo la funzione (chiave di servizio) può leggere e scrivere

-- Segnalazioni di spiegazioni sbagliate (niente documenti, niente cifre)
create table if not exists public.spiegamelo_segnalazioni (
  id bigserial primary key,
  creato timestamptz not null default now(),
  tipo_doc text,
  voce text,
  spiegazione text,
  commento text
);
alter table public.spiegamelo_segnalazioni enable row level security;
-- l'admin del sito può leggerle dalla dashboard; nessun accesso pubblico
grant select, insert on public.spiegamelo_segnalazioni to service_role;
grant usage, select on sequence public.spiegamelo_segnalazioni_id_seq to service_role;
