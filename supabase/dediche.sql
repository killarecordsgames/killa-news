-- Killa Radio: il lunedì delle dediche
create table if not exists public.dediche (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  nickname text not null,
  testo text not null check (char_length(testo) between 3 and 200),
  brano_file text not null,
  brano_titolo text not null,
  brano_artista text not null default '',
  brano_durata real not null default 0,
  settimana date not null,              -- il lunedì in cui va in onda
  stato text not null default 'in_attesa' check (stato in ('in_attesa','approvata','scartata','scaduta')),
  endpoint text,                        -- notifica push del dispositivo da cui è stata mandata
  creata_il timestamptz not null default now(),
  decisa_il timestamptz,
  orario timestamptz,                   -- quando va in onda (deciso alla chiusura del lunedì)
  avviso_orario timestamptz,            -- notifica "andrà in onda alle..."
  promemoria timestamptz,               -- notifica "sta per essere trasmessa"
  unique (user_id, settimana)
);
create index if not exists dediche_settimana on public.dediche (settimana, stato, creata_il);

create table if not exists public.dediche_settimane (
  settimana date primary key,
  chiusa_il timestamptz not null default now(),
  totale int not null default 0
);

alter table public.dediche enable row level security;
alter table public.dediche_settimane enable row level security;
revoke all on public.dediche, public.dediche_settimane from anon, authenticated;
grant select, insert, update, delete on public.dediche, public.dediche_settimane to service_role;
grant usage, select on sequence public.dediche_id_seq to service_role;
