-- Amministratore: elenco dei profili e messaggi "di servizio" (benvenuto, suggerimenti) come Killa Records.
-- I messaggi partono dall'azienda di sistema "Killa Records – Spiegamelo Lavoro", che appartiene all'amministratore.

alter table public.sl_aziende add column if not exists sistema boolean not null default false;

create or replace function public.sl_admin_sistema() returns bigint
language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  if not exists (select 1 from admins where user_id = auth.uid()) then raise exception 'Solo per gli amministratori.'; end if;
  select id into v from sl_aziende where sistema limit 1;
  if v is null then
    if exists (select 1 from sl_aziende where user_id = auth.uid()) then
      update sl_aziende set sistema = true, verificata = true where user_id = auth.uid() returning id into v;
    else
      insert into sl_aziende (user_id, nome, piva, settore, sito, email, descrizione, verificata, sistema)
      values (auth.uid(), 'Killa Records – Spiegamelo Lavoro', '00000000000', 'Altro', 'https://www.killarecordsgames.com/spiegamelo-lavoro',
              'info@killarecordsgames.com', 'Il servizio Spiegamelo Lavoro di Killa Records: messaggi di benvenuto e consigli per chi cerca lavoro.', true, true)
      returning id into v;
    end if;
  end if;
  return v;
end $$;

create or replace function public.sl_admin_profili() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_az bigint;
begin
  if not exists (select 1 from admins where user_id = auth.uid()) then raise exception 'Solo per gli amministratori.'; end if;
  v_az := sl_admin_sistema();
  return jsonb_build_object(
    'persone', (select count(*) from sl_persone where nome <> ''),
    'disponibili', (select count(*) from sl_persone where nome <> '' and disponibilita = 'subito'),
    'con_cv', (select count(*) from sl_persone where cv is not null),
    'aziende', (select count(*) from sl_aziende where not sistema),
    'aziende_verificate', (select count(*) from sl_aziende where verificata and not sistema),
    'conversazioni', (select count(*) from sl_conversazioni where azienda_id <> v_az),
    'notifiche', (select count(distinct user_id) from sl_push),
    'elenco', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.user_id, 'nome', p.nome, 'cognome', p.cognome, 'citta', p.citta, 'cerca', p.cerca,
        'disponibilita', p.disponibilita, 'disponibile_dal', p.disponibile_dal, 'visibilita', p.visibilita,
        'messaggi', p.accetta_messaggi, 'cv', p.cv is not null, 'aggiornato', p.aggiornato, 'lingua', p.lingua,
        'eta', case when p.nascita is null then null else extract(year from age(p.nascita))::int end,
        'esperienze', (select count(*) from sl_esperienze e where e.user_id = p.user_id),
        'conv', (select c.id from sl_conversazioni c where c.persona_id = p.user_id and c.azienda_id = v_az),
        'scritto', exists (select 1 from sl_conversazioni c join sl_messaggi m on m.conversazione_id = c.id where c.persona_id = p.user_id and c.azienda_id = v_az)
      ) order by p.aggiornato desc), '[]') from sl_persone p where p.nome <> '')
  );
end $$;

-- apre (o ritrova) la conversazione tra Killa Records e una persona
create or replace function public.sl_admin_scrivi(p_persona uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_az bigint; v_id bigint;
begin
  v_az := sl_admin_sistema();
  if not exists (select 1 from sl_persone where user_id = p_persona and accetta_messaggi) then raise exception 'Questa persona non vuole ricevere messaggi.'; end if;
  select id into v_id from sl_conversazioni where persona_id = p_persona and azienda_id = v_az;
  if v_id is null then
    insert into sl_conversazioni (persona_id, azienda_id, aperta_da) values (p_persona, v_az, 'azienda') returning id into v_id;
  end if;
  return v_id;
end $$;

-- stesso messaggio a tutte le persone che non hanno ancora ricevuto niente da Killa Records (o a tutte)
create or replace function public.sl_admin_messaggio_tutti(p_testo text, p_solo_nuovi boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_az bigint; r record; v_conv bigint; ids bigint[] := '{}'; t text := btrim(coalesce(p_testo,''));
begin
  v_az := sl_admin_sistema();
  if t = '' or char_length(t) > 2000 then raise exception 'Scrivi un messaggio (massimo 2000 caratteri).'; end if;
  for r in select p.user_id from sl_persone p where p.nome <> '' and p.accetta_messaggi
           and (not p_solo_nuovi or not exists (select 1 from sl_conversazioni c join sl_messaggi m on m.conversazione_id = c.id where c.persona_id = p.user_id and c.azienda_id = v_az))
           limit 500 loop
    select id into v_conv from sl_conversazioni where persona_id = r.user_id and azienda_id = v_az;
    if v_conv is null then insert into sl_conversazioni (persona_id, azienda_id, aperta_da, letto_persona) values (r.user_id, v_az, 'azienda', now() - interval '1 minute') returning id into v_conv; end if;
    insert into sl_messaggi (conversazione_id, autore, mittente, testo) values (v_conv, 'azienda', auth.uid(), t);
    update sl_conversazioni set ultimo = now(), letto_azienda = now() where id = v_conv;
    ids := ids || v_conv;
  end loop;
  return jsonb_build_object('inviati', coalesce(array_length(ids, 1), 0), 'conversazioni', to_jsonb(ids));
end $$;

do $$ declare f text; begin
  foreach f in array array['sl_admin_sistema()','sl_admin_profili()','sl_admin_scrivi(uuid)','sl_admin_messaggio_tutti(text, boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

