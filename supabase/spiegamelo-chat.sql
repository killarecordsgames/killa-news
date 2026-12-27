-- Spiegamelo Lavoro: messaggi tra lavoratori e aziende verificate, notifiche push per utente, segnalazioni.
-- I messaggi si cancellano da soli dopo 12 mesi. Nessuno vede email o telefono dell'altro se non li scrive.

-- Profilo: contatti visibili alle aziende solo se la persona lo sceglie; messaggi dalle aziende sì/no
alter table public.sl_persone add column if not exists mostra_contatti boolean not null default false;
alter table public.sl_persone add column if not exists accetta_messaggi boolean not null default true;

create table if not exists public.sl_conversazioni (
  id bigint generated always as identity primary key,
  persona_id uuid not null references public.sl_persone(user_id) on delete cascade,
  azienda_id bigint not null references public.sl_aziende(id) on delete cascade,
  annuncio_id bigint,
  aperta_da text not null check (aperta_da in ('persona','azienda')),
  creato timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  letto_persona timestamptz not null default now(),
  letto_azienda timestamptz not null default now(),
  avvisato_persona timestamptz,
  avvisato_azienda timestamptz,
  bloccata_da text check (bloccata_da in ('persona','azienda')),
  unique (persona_id, azienda_id)
);
create table if not exists public.sl_messaggi (
  id bigint generated always as identity primary key,
  conversazione_id bigint not null references public.sl_conversazioni(id) on delete cascade,
  autore text not null check (autore in ('persona','azienda')),
  mittente uuid not null,
  testo text not null check (char_length(testo) between 1 and 2000),
  creato timestamptz not null default now()
);
create index if not exists sl_messaggi_conv on public.sl_messaggi (conversazione_id, id);
create index if not exists sl_messaggi_mitt on public.sl_messaggi (mittente, creato);
create table if not exists public.sl_push (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  creato timestamptz not null default now()
);
create table if not exists public.sl_chat_segnalazioni (
  id bigint generated always as identity primary key,
  conversazione_id bigint not null references public.sl_conversazioni(id) on delete cascade,
  da text not null check (da in ('persona','azienda')),
  motivo text not null check (char_length(motivo) between 1 and 1000),
  creato timestamptz not null default now(),
  gestita boolean not null default false
);

alter table public.sl_conversazioni enable row level security;
alter table public.sl_messaggi enable row level security;
alter table public.sl_push enable row level security;
alter table public.sl_chat_segnalazioni enable row level security;
revoke all on public.sl_conversazioni, public.sl_messaggi, public.sl_push, public.sl_chat_segnalazioni from anon, authenticated;
grant select on public.sl_conversazioni, public.sl_messaggi to authenticated;
grant all on public.sl_conversazioni, public.sl_messaggi, public.sl_push, public.sl_chat_segnalazioni to service_role;

-- ruolo di chi chiama in una conversazione: 'persona', 'azienda' oppure null
create or replace function public.sl_chat_ruolo(p_conv bigint) returns text
language sql stable security definer set search_path = public as $$
  select case when c.persona_id = auth.uid() then 'persona'
              when exists (select 1 from sl_aziende a where a.id = c.azienda_id and a.user_id = auth.uid()) then 'azienda' end
  from sl_conversazioni c where c.id = p_conv
$$;
revoke all on function public.sl_chat_ruolo(bigint) from public;
grant execute on function public.sl_chat_ruolo(bigint) to authenticated;

drop policy if exists sl_conv_leggi on public.sl_conversazioni;
create policy sl_conv_leggi on public.sl_conversazioni for select to authenticated using (public.sl_chat_ruolo(id) is not null);
drop policy if exists sl_msg_leggi on public.sl_messaggi;
create policy sl_msg_leggi on public.sl_messaggi for select to authenticated using (public.sl_chat_ruolo(conversazione_id) is not null);

-- messaggi in tempo reale
do $$ begin
  alter publication supabase_realtime add table public.sl_messaggi;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- pulizia: messaggi più vecchi di 12 mesi e conversazioni ferme da 12 mesi
create or replace function public.sl_chat_pulisci() returns void
language sql security definer set search_path = public as $$
  delete from sl_messaggi where creato < now() - interval '12 months';
  delete from sl_conversazioni where ultimo < now() - interval '12 months';
$$;
revoke all on function public.sl_chat_pulisci() from public;

-- il lavoratore scrive a un'azienda verificata (da un annuncio o dalla scheda)
create or replace function public.sl_chat_apri_persona(p_azienda bigint, p_annuncio bigint default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_n int; p record;
begin
  select * into p from sl_persone where user_id = auth.uid();
  if p is null or coalesce(p.nome,'') = '' then raise exception 'Prima crea il tuo profilo con nome e cognome.'; end if;
  if p.nascita is not null and p.nascita > (current_date - interval '16 years')::date then raise exception 'Potrai scrivere alle aziende quando compi 16 anni.'; end if;
  if not exists (select 1 from sl_aziende where id = p_azienda and verificata) then raise exception 'Azienda non trovata.'; end if;
  if exists (select 1 from sl_aziende where id = p_azienda and user_id = auth.uid()) then raise exception 'Non puoi scrivere alla tua azienda.'; end if;
  select id into v_id from sl_conversazioni where persona_id = auth.uid() and azienda_id = p_azienda;
  if v_id is not null then return v_id; end if;
  select count(*) into v_n from sl_conversazioni where persona_id = auth.uid() and aperta_da = 'persona' and creato > now() - interval '1 day';
  if v_n >= 10 then raise exception 'Oggi hai già scritto a 10 aziende: riprova domani.'; end if;
  insert into sl_conversazioni (persona_id, azienda_id, annuncio_id, aperta_da) values (auth.uid(), p_azienda, p_annuncio, 'persona') returning id into v_id;
  return v_id;
end $$;

-- l'azienda verificata contatta un candidato visibile
create or replace function public.sl_chat_apri_azienda(p_persona uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_az bigint; v_id bigint; v_n int;
begin
  select id into v_az from sl_aziende where user_id = auth.uid() and verificata;
  if v_az is null then raise exception 'Solo le aziende verificate possono contattare i candidati.'; end if;
  if p_persona = auth.uid() then raise exception 'Non puoi scrivere a te stesso.'; end if;
  select id into v_id from sl_conversazioni where persona_id = p_persona and azienda_id = v_az;
  if v_id is not null then return v_id; end if;
  if not exists (select 1 from sl_persone where user_id = p_persona and visibilita in ('aziende','tutti') and accetta_messaggi
                 and (nascita is null or nascita <= (current_date - interval '16 years')::date)) then
    raise exception 'Questa persona non riceve messaggi dalle aziende.'; end if;
  select count(*) into v_n from sl_conversazioni where azienda_id = v_az and aperta_da = 'azienda' and creato > now() - interval '1 day';
  if v_n >= 20 then raise exception 'Oggi avete già contattato 20 persone: riprovate domani.'; end if;
  insert into sl_conversazioni (persona_id, azienda_id, aperta_da) values (p_persona, v_az, 'azienda') returning id into v_id;
  return v_id;
end $$;

-- manda un messaggio
create or replace function public.sl_chat_invia(p_conv bigint, p_testo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r text; c record; v_n int; m record; t text := btrim(coalesce(p_testo,''));
begin
  r := sl_chat_ruolo(p_conv);
  if r is null then raise exception 'Conversazione non trovata.'; end if;
  if t = '' then raise exception 'Il messaggio è vuoto.'; end if;
  if char_length(t) > 2000 then raise exception 'Il messaggio è troppo lungo (massimo 2000 caratteri).'; end if;
  select * into c from sl_conversazioni where id = p_conv;
  if c.bloccata_da is not null then raise exception 'Questa conversazione è bloccata.'; end if;
  if r = 'persona' and not exists (select 1 from sl_aziende where id = c.azienda_id and verificata) then raise exception 'Questa azienda non è più verificata.'; end if;
  select count(*) into v_n from sl_messaggi where mittente = auth.uid() and creato > now() - interval '1 hour';
  if v_n >= 60 then raise exception 'Hai mandato molti messaggi: aspetta un po'' e riprova.'; end if;
  insert into sl_messaggi (conversazione_id, autore, mittente, testo) values (p_conv, r, auth.uid(), t) returning * into m;
  update sl_conversazioni set ultimo = m.creato,
    letto_persona = case when r = 'persona' then m.creato else letto_persona end,
    letto_azienda = case when r = 'azienda' then m.creato else letto_azienda end
  where id = p_conv;
  if random() < 0.02 then perform sl_chat_pulisci(); end if;
  return jsonb_build_object('id', m.id, 'autore', m.autore, 'testo', m.testo, 'creato', m.creato);
end $$;

-- elenco delle mie conversazioni (come lavoratore e come azienda)
create or replace function public.sl_chat_lista() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'ultimo' desc), '[]') from (
    select jsonb_build_object('id', c.id, 'ruolo', r.ruolo, 'ultimo', c.ultimo, 'bloccata', c.bloccata_da,
      'altro', case when r.ruolo = 'persona' then a.nome else p.nome || ' ' || p.cognome end,
      'azienda_id', c.azienda_id, 'verificata', a.verificata,
      'non_letti', (select count(*) from sl_messaggi m where m.conversazione_id = c.id and m.autore <> r.ruolo
                     and m.creato > case when r.ruolo = 'persona' then c.letto_persona else c.letto_azienda end),
      'anteprima', (select left(m.testo, 80) from sl_messaggi m where m.conversazione_id = c.id order by m.id desc limit 1),
      'annuncio', (select an.titolo from spiegamelo_annunci an where an.id = c.annuncio_id)) x
    from sl_conversazioni c
    join sl_aziende a on a.id = c.azienda_id
    join sl_persone p on p.user_id = c.persona_id
    cross join lateral (select case when c.persona_id = auth.uid() then 'persona' when a.user_id = auth.uid() then 'azienda' end as ruolo) r
    where r.ruolo is not null
  ) t
$$;

create or replace function public.sl_chat_letto(p_conv bigint) returns void
language plpgsql security definer set search_path = public as $$
declare r text := sl_chat_ruolo(p_conv);
begin
  if r = 'persona' then update sl_conversazioni set letto_persona = now() where id = p_conv;
  elsif r = 'azienda' then update sl_conversazioni set letto_azienda = now() where id = p_conv; end if;
end $$;

create or replace function public.sl_chat_blocca(p_conv bigint, p_blocca boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r text := sl_chat_ruolo(p_conv);
begin
  if r is null then raise exception 'Conversazione non trovata.'; end if;
  if p_blocca then update sl_conversazioni set bloccata_da = r where id = p_conv and bloccata_da is null;
  else update sl_conversazioni set bloccata_da = null where id = p_conv and bloccata_da = r; end if;
end $$;

-- iscrizione alle notifiche di questo dispositivo per l'utente
create or replace function public.sl_push_salva(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Accedi.'; end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000 or coalesce(p_p256dh,'') = '' or coalesce(p_auth,'') = '' then raise exception 'Iscrizione non valida.'; end if;
  delete from sl_push where endpoint = p_endpoint;
  insert into sl_push (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, left(p_p256dh, 200), left(p_auth, 100));
  delete from sl_push where user_id = auth.uid() and id not in (select id from sl_push where user_id = auth.uid() order by creato desc limit 5);
end $$;
create or replace function public.sl_push_togli(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from sl_push where endpoint = p_endpoint and user_id = auth.uid();
$$;
create or replace function public.sl_push_attiva(p_endpoint text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sl_push where endpoint = p_endpoint and user_id = auth.uid());
$$;

-- amministratore: segnalazioni con i messaggi della sola conversazione segnalata
create or replace function public.sl_admin_chat() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from admins where user_id = auth.uid()) then raise exception 'Solo per gli amministratori.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'creato', s.creato, 'da', s.da, 'motivo', s.motivo, 'conv', c.id,
      'persona', p.nome || ' ' || p.cognome, 'azienda', a.nome, 'bloccata', c.bloccata_da,
      'messaggi', (select coalesce(jsonb_agg(jsonb_build_object('autore', m.autore, 'testo', m.testo, 'creato', m.creato) order by m.id), '[]')
                   from (select * from sl_messaggi where conversazione_id = c.id order by id desc limit 50) m)) order by s.creato desc), '[]')
    from sl_chat_segnalazioni s join sl_conversazioni c on c.id = s.conversazione_id
    join sl_persone p on p.user_id = c.persona_id join sl_aziende a on a.id = c.azienda_id
    where not s.gestita);
end $$;
create or replace function public.sl_admin_chat_decidi(p_segn bigint, p_blocca boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_conv bigint;
begin
  if not exists (select 1 from admins where user_id = auth.uid()) then raise exception 'Solo per gli amministratori.'; end if;
  update sl_chat_segnalazioni set gestita = true where id = p_segn returning conversazione_id into v_conv;
  if p_blocca and v_conv is not null then update sl_conversazioni set bloccata_da = coalesce(bloccata_da, 'azienda') where id = v_conv; end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['sl_chat_apri_persona(bigint, bigint)','sl_chat_apri_azienda(uuid)','sl_chat_invia(bigint, text)','sl_chat_lista()','sl_chat_letto(bigint)',
    'sl_chat_blocca(bigint, boolean)','sl_push_salva(text, text, text)','sl_push_togli(text)','sl_push_attiva(text)','sl_admin_chat()','sl_admin_chat_decidi(bigint, boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- ricerca candidati: id per contattare, contatti solo se la persona vuole
create or replace function public.sl_cerca_persone(p_cosa text, p_dove text, p_tutti boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean; res jsonb;
begin
  select exists (select 1 from sl_aziende where user_id = auth.uid() and verificata) into ok;
  if not ok then return jsonb_build_object('errore', 'Solo le aziende verificate possono cercare candidati.'); end if;
  select coalesce(jsonb_agg(x order by x->>'aggiornato' desc), '[]') into res from (
    select jsonb_build_object('id', p.user_id, 'nome', p.nome, 'cognome', p.cognome, 'citta', p.citta, 'cerca', p.cerca,
      'telefono', case when p.mostra_contatti then p.telefono end, 'email', case when p.mostra_contatti then u.email end,
      'messaggi', p.accetta_messaggi,
      'presentazione', p.presentazione, 'cv', p.cv, 'aggiornato', p.aggiornato,
      'disponibilita', p.disponibilita, 'disponibile_dal', p.disponibile_dal,
      'minorenne', coalesce(p.nascita > (current_date - interval '18 years')::date, false),
      'esperienze', (select coalesce(jsonb_agg(jsonb_build_object('azienda', e.azienda_nome, 'ruolo', e.ruolo, 'citta', e.citta, 'dal', e.dal, 'al', e.al, 'stato', e.stato) order by e.dal desc nulls last), '[]')
                     from sl_esperienze e where e.user_id = p.user_id and e.stato in ('dichiarata','confermata'))) x
    from sl_persone p join auth.users u on u.id = p.user_id
    where p.visibilita in ('aziende','tutti') and p.nome <> '' and p.user_id <> auth.uid()
      and (p.nascita is null or p.nascita <= (current_date - interval '16 years')::date)
      and (p_tutti or p.disponibilita <> 'no')
      and (coalesce(p_cosa,'') = '' or p.cerca ilike '%' || p_cosa || '%' or p.presentazione ilike '%' || p_cosa || '%')
      and (coalesce(p_dove,'') = '' or p.citta ilike '%' || p_dove || '%')
    limit 50) t;
  return jsonb_build_object('persone', res);
end $$;
revoke all on function public.sl_cerca_persone(text, text, boolean) from public;
grant execute on function public.sl_cerca_persone(text, text, boolean) to authenticated;
