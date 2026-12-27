-- Età minima per il profilo: 15 anni. Sotto i 16 il profilo resta privato; da minorenne mai visibile a chi ha solo il link.
alter table public.sl_persone add column if not exists nascita date;

create or replace function public.sl_persone_eta() returns trigger
language plpgsql as $$
begin
  if new.nascita is null then
    if tg_op = 'INSERT' then raise exception 'Data di nascita mancante'; end if;
    return new;
  end if;
  if new.nascita > (current_date - interval '15 years')::date then raise exception 'Per il profilo servono almeno 15 anni'; end if;
  if new.nascita < date '1900-01-01' then raise exception 'Data di nascita non valida'; end if;
  if new.nascita > (current_date - interval '16 years')::date then new.visibilita := 'privato';
  elsif new.nascita > (current_date - interval '18 years')::date and new.visibilita = 'tutti' then new.visibilita := 'aziende';
  end if;
  return new;
end $$;
drop trigger if exists sl_persone_eta on public.sl_persone;
create trigger sl_persone_eta before insert or update on public.sl_persone for each row execute function public.sl_persone_eta();

-- Chi compie gli anni dopo il salvataggio: la ricerca e la scheda pubblica controllano l'età al momento
create or replace function public.sl_cerca_persone(p_cosa text, p_dove text, p_tutti boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean; res jsonb;
begin
  select exists (select 1 from sl_aziende where user_id = auth.uid() and verificata) into ok;
  if not ok then return jsonb_build_object('errore', 'Solo le aziende verificate possono cercare candidati.'); end if;
  select coalesce(jsonb_agg(x order by x->>'aggiornato' desc), '[]') into res from (
    select jsonb_build_object('nome', p.nome, 'cognome', p.cognome, 'citta', p.citta, 'cerca', p.cerca, 'telefono', p.telefono,
      'presentazione', p.presentazione, 'cv', p.cv, 'aggiornato', p.aggiornato, 'email', u.email,
      'disponibilita', p.disponibilita, 'disponibile_dal', p.disponibile_dal,
      'minorenne', coalesce(p.nascita > (current_date - interval '18 years')::date, false),
      'esperienze', (select coalesce(jsonb_agg(jsonb_build_object('azienda', e.azienda_nome, 'ruolo', e.ruolo, 'citta', e.citta, 'dal', e.dal, 'al', e.al, 'stato', e.stato) order by e.dal desc nulls last), '[]')
                     from sl_esperienze e where e.user_id = p.user_id and e.stato in ('dichiarata','confermata'))) x
    from sl_persone p join auth.users u on u.id = p.user_id
    where p.visibilita in ('aziende','tutti') and p.nome <> ''
      and (p.nascita is null or p.nascita <= (current_date - interval '16 years')::date)
      and (p_tutti or p.disponibilita <> 'no')
      and (coalesce(p_cosa,'') = '' or p.cerca ilike '%' || p_cosa || '%' or p.presentazione ilike '%' || p_cosa || '%')
      and (coalesce(p_dove,'') = '' or p.citta ilike '%' || p_dove || '%')
    limit 50) t;
  return jsonb_build_object('persone', res);
end $$;
revoke all on function public.sl_cerca_persone(text, text, boolean) from public;
grant execute on function public.sl_cerca_persone(text, text, boolean) to authenticated;
