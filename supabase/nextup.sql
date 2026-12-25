-- NEXT UP BATTLE: sfide settimanali per beatmaker e cantanti (Killa Records)
-- Da incollare nell'Editor SQL del progetto Supabase del sito (lo stesso di News e Vault).
-- Usa la tabella public.admins che esiste già: chi è lì dentro è amministratore anche qui.
-- Tutte le tabelle hanno il prefisso nub_ e la sicurezza RLS attiva.

-- ---------- amministratore ----------
create or replace function public.nub_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- profili ----------
-- Parte pubblica: solo nome d'arte, breve bio e link social.
create table if not exists public.nub_artisti (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome_arte text not null check (char_length(nome_arte) between 3 and 24 and nome_arte ~ '^[A-Za-z0-9 ._-]+$'),
  bio text not null default '' check (char_length(bio) <= 280),
  link_social text not null default '' check (link_social = '' or link_social ~ '^https://'),
  lingua text not null default 'it' check (lingua in ('it', 'en')),
  minorenne boolean not null default false,
  creato_il timestamptz not null default now()
);
create unique index if not exists nub_artisti_nome on public.nub_artisti (lower(nome_arte));

-- Parte privata: la vedono solo il diretto interessato e l'admin.
create table if not exists public.nub_privati (
  user_id uuid primary key references public.nub_artisti (user_id) on delete cascade,
  data_nascita date not null,
  telefono text not null default '' check (char_length(telefono) <= 30),
  telegram text not null default '' check (char_length(telegram) <= 40),
  instagram text not null default '' check (char_length(instagram) <= 40),
  accetta_regole_il timestamptz not null default now()
);

-- Età: sotto i 14 anni non si entra; dai 14 ai 17 si è "minorenne".
create or replace function public.nub_controlla_eta() returns trigger
language plpgsql security definer set search_path = public as $$
declare anni int;
begin
  anni := extract(year from age(current_date, new.data_nascita));
  if anni < 14 then
    raise exception 'Per partecipare a Next Up Battle servono almeno 14 anni.';
  end if;
  update public.nub_artisti set minorenne = (anni < 18) where user_id = new.user_id;
  return new;
end $$;
drop trigger if exists nub_privati_eta on public.nub_privati;
create trigger nub_privati_eta after insert or update of data_nascita on public.nub_privati
  for each row execute function public.nub_controlla_eta();

-- L'utente non può cambiarsi da solo il campo "minorenne".
create or replace function public.nub_blocca_minorenne() returns trigger
language plpgsql as $$
begin
  if new.minorenne is distinct from old.minorenne and current_user = 'authenticated' then
    new.minorenne := old.minorenne;
  end if;
  return new;
end $$;
drop trigger if exists nub_artisti_minorenne on public.nub_artisti;
create trigger nub_artisti_minorenne before update on public.nub_artisti
  for each row execute function public.nub_blocca_minorenne();

-- Genitore o tutore per i 14-17enni. L'approvazione la scrive solo la funzione
-- nextup (chiave di servizio) quando il genitore apre il link ricevuto per email.
create table if not exists public.nub_genitori (
  user_id uuid primary key references public.nub_artisti (user_id) on delete cascade,
  email text not null check (char_length(email) between 5 and 254),
  nome_completo text not null default '',
  token_hash text,
  approvato_il timestamptz
);

create or replace function public.nub_puo_vincere(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select not a.minorenne from public.nub_artisti a where a.user_id = uid), false)
      or exists (select 1 from public.nub_genitori g where g.user_id = uid and g.approvato_il is not null);
$$;

-- ---------- sfide ----------
create table if not exists public.nub_sfide (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('beat', 'voce')),
  titolo_it text not null,
  titolo_en text not null,
  descrizione_it text not null default '',
  descrizione_en text not null default '',
  file_path text,                      -- campione (beat) o base vincitrice (voce) nel bucket nub-audio
  base_da uuid,                        -- per le sfide "voce": la proposta beat che ha vinto
  apre timestamptz not null,
  chiude_invii timestamptz not null,
  chiude_voto timestamptz not null,
  pubblicata boolean not null default false,
  creata_il timestamptz not null default now(),
  check (apre < chiude_invii and chiude_invii < chiude_voto)
);

-- ---------- proposte ----------
create table if not exists public.nub_proposte (
  id uuid primary key default gen_random_uuid(),
  sfida_id uuid not null references public.nub_sfide (id) on delete cascade,
  user_id uuid not null references public.nub_artisti (user_id) on delete cascade,
  titolo text not null check (char_length(titolo) between 1 and 60),
  file_path text,                      -- nub-audio/<sfida_id>/<id>.mp3, scritto dopo il caricamento
  creata_il timestamptz not null default now(),
  aggiornata_il timestamptz not null default now(),
  unique (sfida_id, user_id)           -- UNA proposta a settimana per sfida
);
alter table public.nub_sfide drop constraint if exists nub_sfide_base_da_fkey;
alter table public.nub_sfide add constraint nub_sfide_base_da_fkey
  foreign key (base_da) references public.nub_proposte (id) on delete set null;

create or replace function public.nub_invii_aperti(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nub_sfide s
                 where s.id = sid and s.pubblicata and now() between s.apre and s.chiude_invii);
$$;

create or replace function public.nub_voto_aperto(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nub_sfide s
                 where s.id = sid and s.pubblicata and now() > s.chiude_invii and now() <= s.chiude_voto);
$$;

create or replace function public.nub_email_verificata() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null);
$$;

-- Dopo la scadenza degli invii la proposta non si può più cambiare.
create or replace function public.nub_proposta_modifica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.nub_is_admin() then
    if not public.nub_invii_aperti(new.sfida_id) then
      raise exception 'Gli invii per questa sfida sono chiusi.';
    end if;
    new.user_id := old.user_id;
    new.sfida_id := old.sfida_id;
  end if;
  new.aggiornata_il := now();
  return new;
end $$;
drop trigger if exists nub_proposte_modifica on public.nub_proposte;
create trigger nub_proposte_modifica before update on public.nub_proposte
  for each row execute function public.nub_proposta_modifica();

-- ---------- voti ----------
create table if not exists public.nub_voti (
  proposta_id uuid not null references public.nub_proposte (id) on delete cascade,
  votante uuid not null references auth.users (id) on delete cascade,
  voto smallint not null check (voto between 1 and 5),
  creato_il timestamptz not null default now(),
  primary key (proposta_id, votante)
);

-- Si può votare una proposta solo se non è propria e la sfida è in fase di voto.
create or replace function public.nub_puo_votare(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nub_proposte p
                 where p.id = pid and p.user_id <> auth.uid() and p.file_path is not null
                   and public.nub_voto_aperto(p.sfida_id));
$$;

-- ---------- messaggi (solo tra Killa Records e il partecipante) ----------
create table if not exists public.nub_messaggi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.nub_artisti (user_id) on delete cascade,
  da_admin boolean not null default false,
  testo text not null check (char_length(testo) between 1 and 4000),
  creato_il timestamptz not null default now(),
  letto_il timestamptz
);
create index if not exists nub_messaggi_utente on public.nub_messaggi (user_id, creato_il desc);

-- ---------- vincitori ----------
create table if not exists public.nub_vincitori (
  sfida_id uuid primary key references public.nub_sfide (id) on delete cascade,
  proposta_id uuid not null references public.nub_proposte (id) on delete cascade,
  user_id uuid not null references public.nub_artisti (user_id) on delete cascade,
  proclamato_il timestamptz not null default now(),
  risposta_entro timestamptz not null default now() + interval '7 days',
  ha_risposto boolean not null default false,
  stato_canzone text not null default 'in_attesa'
    check (stato_canzone in ('in_attesa', 'in_lavorazione', 'uscita', 'passato_al_secondo')),
  link_spotify text not null default ''
);

-- ---------- sicurezza (RLS) ----------
alter table public.nub_artisti   enable row level security;
alter table public.nub_privati   enable row level security;
alter table public.nub_genitori  enable row level security;
alter table public.nub_sfide     enable row level security;
alter table public.nub_proposte  enable row level security;
alter table public.nub_voti      enable row level security;
alter table public.nub_messaggi  enable row level security;
alter table public.nub_vincitori enable row level security;

revoke all on public.nub_artisti, public.nub_privati, public.nub_genitori, public.nub_sfide,
  public.nub_proposte, public.nub_voti, public.nub_messaggi, public.nub_vincitori from anon, authenticated;

grant select on public.nub_artisti, public.nub_sfide, public.nub_vincitori to anon, authenticated;
grant insert, update on public.nub_artisti to authenticated;
grant select, insert, update on public.nub_privati to authenticated;
grant select, insert, update on public.nub_genitori to authenticated;
grant insert, update, delete on public.nub_sfide, public.nub_vincitori to authenticated;
grant select, insert, update, delete on public.nub_proposte to authenticated;
grant select, insert on public.nub_voti to authenticated;
grant select, insert, update on public.nub_messaggi to authenticated;

-- artisti
drop policy if exists nub_artisti_leggi on public.nub_artisti;
create policy nub_artisti_leggi on public.nub_artisti for select using (true);
drop policy if exists nub_artisti_crea on public.nub_artisti;
create policy nub_artisti_crea on public.nub_artisti for insert to authenticated
  with check (user_id = auth.uid() and minorenne = false);
drop policy if exists nub_artisti_modifica on public.nub_artisti;
create policy nub_artisti_modifica on public.nub_artisti for update to authenticated
  using (user_id = auth.uid() or public.nub_is_admin()) with check (user_id = auth.uid() or public.nub_is_admin());

-- dati privati
drop policy if exists nub_privati_tutto on public.nub_privati;
create policy nub_privati_tutto on public.nub_privati for all to authenticated
  using (user_id = auth.uid() or public.nub_is_admin()) with check (user_id = auth.uid());

-- genitori: il ragazzo scrive solo l'email; l'approvazione la scrive la funzione con chiave di servizio
drop policy if exists nub_genitori_leggi on public.nub_genitori;
create policy nub_genitori_leggi on public.nub_genitori for select to authenticated
  using (user_id = auth.uid() or public.nub_is_admin());
drop policy if exists nub_genitori_crea on public.nub_genitori;
create policy nub_genitori_crea on public.nub_genitori for insert to authenticated
  with check (user_id = auth.uid() and approvato_il is null and token_hash is null);
drop policy if exists nub_genitori_modifica on public.nub_genitori;
create policy nub_genitori_modifica on public.nub_genitori for update to authenticated
  using (user_id = auth.uid() and approvato_il is null)
  with check (user_id = auth.uid() and approvato_il is null and token_hash is null);

-- sfide: tutti vedono quelle pubblicate, solo l'admin crea e modifica
drop policy if exists nub_sfide_leggi on public.nub_sfide;
create policy nub_sfide_leggi on public.nub_sfide for select using (pubblicata or public.nub_is_admin());
drop policy if exists nub_sfide_admin on public.nub_sfide;
create policy nub_sfide_admin on public.nub_sfide for all to authenticated
  using (public.nub_is_admin()) with check (public.nub_is_admin());

-- proposte: ognuno vede e gestisce solo la sua; l'ascolto anonimo passa dalla funzione nub_da_votare
drop policy if exists nub_proposte_leggi on public.nub_proposte;
create policy nub_proposte_leggi on public.nub_proposte for select to authenticated
  using (user_id = auth.uid() or public.nub_is_admin());
drop policy if exists nub_proposte_crea on public.nub_proposte;
create policy nub_proposte_crea on public.nub_proposte for insert to authenticated
  with check (user_id = auth.uid() and public.nub_email_verificata() and public.nub_invii_aperti(sfida_id)
              and exists (select 1 from public.nub_privati p where p.user_id = auth.uid()));
drop policy if exists nub_proposte_modifica on public.nub_proposte;
create policy nub_proposte_modifica on public.nub_proposte for update to authenticated
  using (user_id = auth.uid() or public.nub_is_admin()) with check (user_id = auth.uid() or public.nub_is_admin());
drop policy if exists nub_proposte_elimina on public.nub_proposte;
create policy nub_proposte_elimina on public.nub_proposte for delete to authenticated
  using ((user_id = auth.uid() and public.nub_invii_aperti(sfida_id)) or public.nub_is_admin());

-- voti: un voto per proposta, niente autovoto, solo durante la fase di voto
drop policy if exists nub_voti_leggi on public.nub_voti;
create policy nub_voti_leggi on public.nub_voti for select to authenticated
  using (votante = auth.uid() or public.nub_is_admin());
drop policy if exists nub_voti_crea on public.nub_voti;
create policy nub_voti_crea on public.nub_voti for insert to authenticated
  with check (votante = auth.uid() and public.nub_email_verificata() and public.nub_puo_votare(proposta_id));

-- messaggi: il partecipante vede i suoi e risponde; l'admin vede e scrive a tutti
drop policy if exists nub_messaggi_leggi on public.nub_messaggi;
create policy nub_messaggi_leggi on public.nub_messaggi for select to authenticated
  using (user_id = auth.uid() or public.nub_is_admin());
drop policy if exists nub_messaggi_scrivi on public.nub_messaggi;
create policy nub_messaggi_scrivi on public.nub_messaggi for insert to authenticated
  with check ((user_id = auth.uid() and da_admin = false and letto_il is null)
              or (public.nub_is_admin() and da_admin = true));
drop policy if exists nub_messaggi_letto on public.nub_messaggi;
create policy nub_messaggi_letto on public.nub_messaggi for update to authenticated
  using (user_id = auth.uid() or public.nub_is_admin()) with check (user_id = auth.uid() or public.nub_is_admin());

-- Il partecipante può solo segnare come letti i messaggi dell'admin, non cambiare il testo.
create or replace function public.nub_messaggio_modifica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.nub_is_admin() then
    if new.testo is distinct from old.testo or new.da_admin is distinct from old.da_admin
       or new.user_id is distinct from old.user_id or new.creato_il is distinct from old.creato_il then
      raise exception 'Puoi solo segnare il messaggio come letto.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists nub_messaggi_modifica on public.nub_messaggi;
create trigger nub_messaggi_modifica before update on public.nub_messaggi
  for each row execute function public.nub_messaggio_modifica();

-- vincitori: tutti li vedono, solo l'admin li proclama
drop policy if exists nub_vincitori_leggi on public.nub_vincitori;
create policy nub_vincitori_leggi on public.nub_vincitori for select using (true);
drop policy if exists nub_vincitori_admin on public.nub_vincitori;
create policy nub_vincitori_admin on public.nub_vincitori for all to authenticated
  using (public.nub_is_admin()) with check (public.nub_is_admin());

-- ---------- funzioni per il sito ----------
-- Proposte da ascoltare e votare: anonime, in ordine casuale, senza le proprie.
create or replace function public.nub_da_votare(sid uuid)
returns table (proposta_id uuid, titolo text, file_path text, mio_voto smallint)
language sql stable security definer set search_path = public as $$
  select p.id, p.titolo, p.file_path,
         (select v.voto from public.nub_voti v where v.proposta_id = p.id and v.votante = auth.uid())
  from public.nub_proposte p
  where p.sfida_id = sid and p.file_path is not null and public.nub_voto_aperto(sid)
    and p.user_id is distinct from auth.uid()
  order by md5(p.id::text || coalesce(auth.uid()::text, ''));
$$;

-- Dopo aver votato si scopre chi l'ha fatta.
create or replace function public.nub_rivela(pid uuid) returns text
language sql stable security definer set search_path = public as $$
  select a.nome_arte from public.nub_proposte p join public.nub_artisti a on a.user_id = p.user_id
  where p.id = pid and (exists (select 1 from public.nub_voti v where v.proposta_id = pid and v.votante = auth.uid())
                        or public.nub_is_admin());
$$;

-- Classifica di una sfida: visibile a tutti solo a voto chiuso, all'admin sempre.
create or replace function public.nub_classifica(sid uuid)
returns table (posizione bigint, proposta_id uuid, nome_arte text, titolo text, media numeric, voti bigint)
language sql stable security definer set search_path = public as $$
  select rank() over (order by avg(v.voto) desc nulls last, count(v.voto) desc),
         p.id, a.nome_arte, p.titolo, round(avg(v.voto), 2), count(v.voto)
  from public.nub_proposte p
  join public.nub_artisti a on a.user_id = p.user_id
  join public.nub_sfide s on s.id = p.sfida_id
  left join public.nub_voti v on v.proposta_id = p.id
  where p.sfida_id = sid and (now() > s.chiude_voto or public.nub_is_admin())
  group by p.id, a.nome_arte, p.titolo;
$$;

-- Messaggi non letti (per il pallino "Hai un nuovo messaggio").
create or replace function public.nub_non_letti() returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from public.nub_messaggi where user_id = auth.uid() and da_admin and letto_il is null;
$$;

revoke all on function public.nub_da_votare(uuid), public.nub_rivela(uuid), public.nub_classifica(uuid),
  public.nub_non_letti(), public.nub_puo_vincere(uuid) from public;
grant execute on function public.nub_da_votare(uuid), public.nub_rivela(uuid), public.nub_non_letti(),
  public.nub_puo_vincere(uuid) to authenticated;
grant execute on function public.nub_classifica(uuid) to anon, authenticated;

-- ---------- file audio (Storage) ----------
-- Cartella privata nub-audio, massimo 10 MB a file, solo MP3/WAV.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nub-audio', 'nub-audio', false, 10485760, array['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Percorso: <sfida_id>/<proposta_id>.mp3 (niente nomi o id degli utenti nel percorso).
drop policy if exists nub_audio_carica on storage.objects;
create policy nub_audio_carica on storage.objects for insert to authenticated
  with check (bucket_id = 'nub-audio' and exists (
    select 1 from public.nub_proposte p
    where p.user_id = auth.uid() and public.nub_invii_aperti(p.sfida_id)
      and name like p.sfida_id::text || '/' || p.id::text || '.%'));
drop policy if exists nub_audio_sostituisci on storage.objects;
create policy nub_audio_sostituisci on storage.objects for update to authenticated
  using (bucket_id = 'nub-audio' and exists (
    select 1 from public.nub_proposte p
    where p.user_id = auth.uid() and public.nub_invii_aperti(p.sfida_id)
      and name like p.sfida_id::text || '/' || p.id::text || '.%'));
drop policy if exists nub_audio_ascolta on storage.objects;
create policy nub_audio_ascolta on storage.objects for select to authenticated
  using (bucket_id = 'nub-audio');
drop policy if exists nub_audio_admin on storage.objects;
create policy nub_audio_admin on storage.objects for all to authenticated
  using (bucket_id = 'nub-audio' and public.nub_is_admin()) with check (bucket_id = 'nub-audio' and public.nub_is_admin());
