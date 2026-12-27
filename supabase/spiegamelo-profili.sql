-- Spiegamelo Lavoro: profili di persone e aziende, esperienze confermate, paga promessa, avvisi per email.
-- Regole: nessun voto sulle persone. Le esperienze "confermate" le decide solo l'azienda (dal link nell'email).

create extension if not exists pgcrypto;

-- ---------- Persone ----------
create table if not exists public.sl_persone (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '', cognome text not null default '',
  citta text not null default '', cerca text not null default '', telefono text not null default '',
  presentazione text not null default '',
  cv jsonb,
  visibilita text not null default 'aziende' check (visibilita in ('privato','aziende','tutti')),
  lingua text not null default 'it',
  aggiornato timestamptz not null default now()
);
alter table public.sl_persone enable row level security;
drop policy if exists sl_persone_mie on public.sl_persone;
create policy sl_persone_mie on public.sl_persone for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.sl_persone to authenticated;
grant all on public.sl_persone to service_role;

-- ---------- Aziende ----------
create table if not exists public.sl_aziende (
  id bigserial primary key,
  user_id uuid unique references auth.users(id) on delete cascade,
  nome text not null, settore text not null default '', piva text not null unique check (piva ~ '^[0-9]{11}$'),
  sito text not null default '', telefono text not null default '', email text not null default '',
  descrizione text not null default '',
  verificata boolean not null default false,
  creato timestamptz not null default now()
);
alter table public.sl_aziende enable row level security;
drop policy if exists sl_aziende_pubbliche on public.sl_aziende;
create policy sl_aziende_pubbliche on public.sl_aziende for select to anon, authenticated using (verificata or user_id = auth.uid());
drop policy if exists sl_aziende_mia_ins on public.sl_aziende;
create policy sl_aziende_mia_ins on public.sl_aziende for insert to authenticated with check (user_id = auth.uid() and not verificata);
drop policy if exists sl_aziende_mia_upd on public.sl_aziende;
create policy sl_aziende_mia_upd on public.sl_aziende for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists sl_aziende_mia_del on public.sl_aziende;
create policy sl_aziende_mia_del on public.sl_aziende for delete to authenticated using (user_id = auth.uid());
grant select on public.sl_aziende to anon, authenticated;
grant insert, update, delete on public.sl_aziende to authenticated;
grant usage, select on sequence public.sl_aziende_id_seq to authenticated;
grant all on public.sl_aziende to service_role;
grant usage, select on sequence public.sl_aziende_id_seq to service_role;

-- l'azienda non può verificarsi da sola; se cambia partita IVA torna da verificare
create or replace function public.sl_aziende_proteggi() returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then new.verificata := false;
    elsif new.piva <> old.piva then new.verificata := false;
    else new.verificata := old.verificata; end if;
  end if;
  return new;
end $$;
drop trigger if exists sl_aziende_proteggi on public.sl_aziende;
create trigger sl_aziende_proteggi before insert or update on public.sl_aziende for each row execute function public.sl_aziende_proteggi();

create table if not exists public.sl_filiali (
  id bigserial primary key,
  azienda_id bigint not null references public.sl_aziende(id) on delete cascade,
  indirizzo text not null default '', citta text not null, provincia text not null default ''
);
alter table public.sl_filiali enable row level security;
drop policy if exists sl_filiali_leggi on public.sl_filiali;
create policy sl_filiali_leggi on public.sl_filiali for select to anon, authenticated
  using (exists (select 1 from public.sl_aziende a where a.id = azienda_id and (a.verificata or a.user_id = auth.uid())));
drop policy if exists sl_filiali_mie on public.sl_filiali;
create policy sl_filiali_mie on public.sl_filiali for all to authenticated
  using (exists (select 1 from public.sl_aziende a where a.id = azienda_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.sl_aziende a where a.id = azienda_id and a.user_id = auth.uid()));
grant select on public.sl_filiali to anon, authenticated;
grant insert, update, delete on public.sl_filiali to authenticated;
grant usage, select on sequence public.sl_filiali_id_seq to authenticated;
grant all on public.sl_filiali to service_role;

-- gli annunci possono appartenere a un'azienda con profilo
alter table public.spiegamelo_annunci add column if not exists azienda_id bigint references public.sl_aziende(id) on delete set null;

-- ---------- Esperienze ----------
create table if not exists public.sl_esperienze (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  azienda_id bigint references public.sl_aziende(id) on delete set null,
  annuncio_id bigint references public.spiegamelo_annunci(id) on delete set null,
  azienda_nome text not null, ruolo text not null, citta text not null default '',
  dal date, al date,
  stato text not null default 'dichiarata' check (stato in ('dichiarata','in_attesa','confermata','rifiutata')),
  token uuid not null default gen_random_uuid(),
  creato timestamptz not null default now()
);
alter table public.sl_esperienze enable row level security;
drop policy if exists sl_esperienze_mie_sel on public.sl_esperienze;
create policy sl_esperienze_mie_sel on public.sl_esperienze for select to authenticated using (user_id = auth.uid());
drop policy if exists sl_esperienze_mie_ins on public.sl_esperienze;
create policy sl_esperienze_mie_ins on public.sl_esperienze for insert to authenticated with check (user_id = auth.uid() and stato = 'dichiarata' and annuncio_id is null and azienda_id is null);
drop policy if exists sl_esperienze_mie_upd on public.sl_esperienze;
create policy sl_esperienze_mie_upd on public.sl_esperienze for update to authenticated using (user_id = auth.uid() and stato = 'dichiarata') with check (user_id = auth.uid() and stato = 'dichiarata' and annuncio_id is null and azienda_id is null);
drop policy if exists sl_esperienze_mie_del on public.sl_esperienze;
create policy sl_esperienze_mie_del on public.sl_esperienze for delete to authenticated using (user_id = auth.uid());
grant select (id, user_id, azienda_id, annuncio_id, azienda_nome, ruolo, citta, dal, al, stato, creato) on public.sl_esperienze to authenticated;
grant insert, update, delete on public.sl_esperienze to authenticated;
grant usage, select on sequence public.sl_esperienze_id_seq to authenticated;
grant all on public.sl_esperienze to service_role;
grant usage, select on sequence public.sl_esperienze_id_seq to service_role;
-- il token di conferma non è tra le colonne leggibili: lo vede solo l'azienda nell'email

-- ---------- La paga promessa è stata rispettata? (solo l'esito, niente importi) ----------
create table if not exists public.sl_paga (
  esperienza_id bigint primary key references public.sl_esperienze(id) on delete cascade,
  annuncio_id bigint references public.spiegamelo_annunci(id) on delete set null,
  azienda_id bigint references public.sl_aziende(id) on delete cascade,
  azienda_nome text not null default '',
  esito text not null check (esito in ('si','meno','non_so')),
  creato timestamptz not null default now()
);
alter table public.sl_paga enable row level security;
grant all on public.sl_paga to service_role;

-- ---------- Avvisi per email ----------
create table if not exists public.sl_avvisi (
  id bigserial primary key,
  email text not null, cosa text not null default '', dove text not null default '',
  lingua text not null default 'it',
  token uuid not null default gen_random_uuid(),
  confermato boolean not null default false,
  creato timestamptz not null default now(),
  ultimo_invio timestamptz
);
create index if not exists sl_avvisi_email on public.sl_avvisi (lower(email));
alter table public.sl_avvisi enable row level security;
grant all on public.sl_avvisi to service_role;
grant usage, select on sequence public.sl_avvisi_id_seq to service_role;

-- ---------- Funzioni ----------
-- la mia esperienza: risposta sulla paga promessa (solo per esperienze confermate trovate con un annuncio di Spiegamelo)
create or replace function public.sl_paga_rispondi(p_esperienza bigint, p_esito text) returns text
language plpgsql security definer set search_path = public as $$
declare e record; nome text;
begin
  if p_esito not in ('si','meno','non_so') then return 'esito non valido'; end if;
  select * into e from sl_esperienze where id = p_esperienza and user_id = auth.uid() and stato = 'confermata' and annuncio_id is not null;
  if not found then return 'non permesso'; end if;
  select azienda into nome from spiegamelo_annunci where id = e.annuncio_id;
  insert into sl_paga (esperienza_id, annuncio_id, azienda_id, azienda_nome, esito) values (e.id, e.annuncio_id, e.azienda_id, coalesce(nome, e.azienda_nome), p_esito)
    on conflict (esperienza_id) do update set esito = excluded.esito, creato = now();
  return 'ok';
end $$;
revoke all on function public.sl_paga_rispondi(bigint, text) from public;
grant execute on function public.sl_paga_rispondi(bigint, text) to authenticated;

create or replace function public.sl_mie_risposte_paga() returns table (esperienza_id bigint, esito text)
language sql security definer set search_path = public as $$
  select p.esperienza_id, p.esito from sl_paga p join sl_esperienze e on e.id = p.esperienza_id where e.user_id = auth.uid();
$$;
revoke all on function public.sl_mie_risposte_paga() from public;
grant execute on function public.sl_mie_risposte_paga() to authenticated;

-- scheda pubblica di un'azienda: dati, filiali, annunci attivi, bollino e paga rispettata (solo numeri complessivi)
create or replace function public.sl_scheda_azienda(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a record; si int; meno int; annunci int; fil jsonb; ann jsonb; bollino boolean;
begin
  select * into a from sl_aziende where id = p_id and verificata;
  if not found then return null; end if;
  select count(*) filter (where esito = 'si'), count(*) filter (where esito = 'meno') into si, meno from sl_paga where azienda_id = p_id;
  select count(*) into annunci from spiegamelo_annunci where azienda_id = p_id and stato in ('pubblicato','ritirato');
  select coalesce(jsonb_agg(jsonb_build_object('indirizzo', indirizzo, 'citta', citta, 'provincia', provincia) order by citta), '[]') into fil from sl_filiali where azienda_id = p_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titolo', titolo, 'citta', citta, 'tipo', tipo, 'ore', ore, 'paga', paga) order by creato desc), '[]') into ann
    from spiegamelo_annunci where azienda_id = p_id and stato = 'pubblicato' and scadenza > now();
  bollino := annunci >= 1 and (si + meno < 3 or si::numeric / (si + meno) >= 0.8);
  return jsonb_build_object('id', a.id, 'nome', a.nome, 'settore', a.settore, 'sito', a.sito, 'telefono', a.telefono, 'email', a.email,
    'descrizione', a.descrizione, 'filiali', fil, 'annunci', ann, 'bollino', bollino, 'paga_si', si, 'paga_meno', meno);
end $$;
revoke all on function public.sl_scheda_azienda(bigint) from public;
grant execute on function public.sl_scheda_azienda(bigint) to anon, authenticated;

-- bollino per una lista di aziende (per i risultati di ricerca)
create or replace function public.sl_bollini(p_ids bigint[]) returns table (azienda_id bigint, nome text, bollino boolean, paga_si int, paga_meno int)
language sql security definer set search_path = public as $$
  select a.id, a.nome,
    (select count(*) from spiegamelo_annunci x where x.azienda_id = a.id and x.stato in ('pubblicato','ritirato')) >= 1
      and (coalesce(s.si,0) + coalesce(s.meno,0) < 3 or s.si::numeric / (s.si + s.meno) >= 0.8),
    coalesce(s.si,0)::int, coalesce(s.meno,0)::int
  from sl_aziende a
  left join (select azienda_id, count(*) filter (where esito='si') si, count(*) filter (where esito='meno') meno from sl_paga group by azienda_id) s on s.azienda_id = a.id
  where a.id = any(p_ids) and a.verificata;
$$;
revoke all on function public.sl_bollini(bigint[]) from public;
grant execute on function public.sl_bollini(bigint[]) to anon, authenticated;

-- per le aziende verificate: candidati che hanno scelto di farsi vedere
create or replace function public.sl_cerca_persone(p_cosa text, p_dove text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean; res jsonb;
begin
  select exists (select 1 from sl_aziende where user_id = auth.uid() and verificata) into ok;
  if not ok then return jsonb_build_object('errore', 'Solo le aziende verificate possono cercare candidati.'); end if;
  select coalesce(jsonb_agg(x order by x->>'aggiornato' desc), '[]') into res from (
    select jsonb_build_object('nome', p.nome, 'cognome', p.cognome, 'citta', p.citta, 'cerca', p.cerca, 'telefono', p.telefono,
      'presentazione', p.presentazione, 'cv', p.cv, 'aggiornato', p.aggiornato, 'email', u.email,
      'esperienze', (select coalesce(jsonb_agg(jsonb_build_object('azienda', e.azienda_nome, 'ruolo', e.ruolo, 'citta', e.citta, 'dal', e.dal, 'al', e.al, 'stato', e.stato) order by e.dal desc nulls last), '[]')
                     from sl_esperienze e where e.user_id = p.user_id and e.stato in ('dichiarata','confermata'))) x
    from sl_persone p join auth.users u on u.id = p.user_id
    where p.visibilita in ('aziende','tutti') and p.nome <> ''
      and (coalesce(p_cosa,'') = '' or p.cerca ilike '%' || p_cosa || '%' or p.presentazione ilike '%' || p_cosa || '%')
      and (coalesce(p_dove,'') = '' or p.citta ilike '%' || p_dove || '%')
    limit 50) t;
  return jsonb_build_object('persone', res);
end $$;
revoke all on function public.sl_cerca_persone(text, text) from public;
grant execute on function public.sl_cerca_persone(text, text) to authenticated;

-- amministratore: aziende da verificare
create or replace function public.sl_admin_aziende() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from admins where user_id = auth.uid()) then return jsonb_build_object('errore', 'Solo per l''amministratore.'); end if;
  return jsonb_build_object('aziende', (select coalesce(jsonb_agg(to_jsonb(a) - 'user_id' order by a.verificata, a.creato desc), '[]') from sl_aziende a));
end $$;
revoke all on function public.sl_admin_aziende() from public;
grant execute on function public.sl_admin_aziende() to authenticated;

create or replace function public.sl_admin_verifica(p_id bigint, p_ok boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from admins where user_id = auth.uid()) then return 'non permesso'; end if;
  update sl_aziende set verificata = p_ok where id = p_id;
  return 'ok';
end $$;
revoke all on function public.sl_admin_verifica(bigint, boolean) from public;
grant execute on function public.sl_admin_verifica(bigint, boolean) to authenticated;
