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

-- Statistiche anonime (nessun testo, nessun IP)
create table if not exists public.spiegamelo_stat (
  id bigserial primary key,
  giorno date not null default current_date,
  tipo text not null,
  lingua text not null,
  fonte text not null
);
alter table public.spiegamelo_stat enable row level security;
grant select, insert on public.spiegamelo_stat to service_role;
grant usage, select on sequence public.spiegamelo_stat_id_seq to service_role;
create index if not exists spiegamelo_stat_giorno on public.spiegamelo_stat (giorno);

create or replace function public.spiegamelo_numeri() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'totale', (select count(*) from spiegamelo_stat),
    'ultimi30', (select count(*) from spiegamelo_stat where giorno > current_date - 30),
    'tipi', coalesce((select json_agg(x order by x.n desc) from (select tipo, count(*) n from spiegamelo_stat where giorno > current_date - 30 group by tipo) x), '[]'::json),
    'lingue', coalesce((select json_agg(y order by y.n desc) from (select lingua, count(*) n from spiegamelo_stat where giorno > current_date - 30 group by lingua) y), '[]'::json)
  );
$$;
revoke all on function public.spiegamelo_numeri() from public;
grant execute on function public.spiegamelo_numeri() to service_role;
