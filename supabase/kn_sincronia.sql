-- Argomenti e preferiti di KILLA NEWS uguali su telefono e PC. Ci accede solo la funzione killa-news-telefono.
create table public.kn_sincronia (
  impronta text primary key check (impronta ~ '^[0-9a-f]{64}$'),
  dati jsonb not null default '{}'::jsonb check (pg_column_size(dati) < 400000),
  versione int not null default 0,
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now()
);
alter table public.kn_sincronia enable row level security;
revoke all on public.kn_sincronia from anon, authenticated;
grant select, insert, update, delete on public.kn_sincronia to service_role;
-- i codici non usati da un anno si cancellano da soli
select cron.schedule('kn-sincronia-pulizia', '40 3 * * *', $$delete from public.kn_sincronia where aggiornato < now() - interval '1 year'$$);
