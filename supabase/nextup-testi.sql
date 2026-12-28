-- Next Up Battle: testo della canzone (scritto dal cantante o ricavato dall'audio e corretto da lui)
alter table public.nub_proposte add column if not exists testo text not null default '' check (char_length(testo) <= 6000);
alter table public.nub_proposte add column if not exists trascrizioni smallint not null default 0;

-- il cantante non può gonfiare da solo il contatore delle trascrizioni
create or replace function public.nub_proposta_contatore() returns trigger
language plpgsql as $$
begin
  if current_user = 'authenticated' then new.trascrizioni := old.trascrizioni; end if;
  return new;
end $$;
drop trigger if exists nub_proposte_contatore on public.nub_proposte;
create trigger nub_proposte_contatore before update on public.nub_proposte
  for each row execute function public.nub_proposta_contatore();

drop function if exists public.nub_da_votare(uuid);
create or replace function public.nub_da_votare(sid uuid)
returns table (proposta_id uuid, titolo text, file_path text, mio_voto smallint, testo text)
language sql stable security definer set search_path = public as $$
  select p.id, p.titolo, p.file_path,
         (select v.voto from public.nub_voti v where v.proposta_id = p.id and v.votante = auth.uid()),
         p.testo
  from public.nub_proposte p
  where p.sfida_id = sid and p.file_path is not null and public.nub_voto_aperto(sid)
    and p.user_id is distinct from auth.uid()
  order by md5(p.id::text || coalesce(auth.uid()::text, ''));
$$;
revoke all on function public.nub_da_votare(uuid) from public;
grant execute on function public.nub_da_votare(uuid) to authenticated;
