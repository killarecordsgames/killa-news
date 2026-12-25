-- Spiegamelo: conteggio anonimo delle richieste all'IA online (nessun testo salvato)
create table if not exists public.spiegamelo_uso (
  id bigserial primary key,
  ip_hash text not null,
  creato timestamptz not null default now()
);
create index if not exists spiegamelo_uso_ip_idx on public.spiegamelo_uso (ip_hash, creato desc);
alter table public.spiegamelo_uso enable row level security;
-- nessuna policy: solo la funzione (chiave di servizio) può leggere e scrivere
