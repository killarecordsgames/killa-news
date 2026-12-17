-- Notifiche di KILLA NEWS per telefono: parole di chi le attiva, senza nome né mail.
create table if not exists public.kn_avvisi (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  parole text[] not null default '{}',
  treni boolean not null default true,
  inviati text[] not null default '{}',
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now()
);
alter table public.kn_avvisi enable row level security;
create table if not exists public.kn_avvisi_stato (id int primary key, ora bigint not null default 0, giro timestamptz not null default now());
alter table public.kn_avvisi_stato enable row level security;
-- chi non apre KILLA NEWS da 6 mesi esce da solo
select cron.schedule('kn-avvisi-pulizia', '50 3 * * *', $$delete from public.kn_avvisi where aggiornato < now() - interval '180 days'$$);
-- ogni 10 minuti: se ci sono notizie nuove, confronta e manda le notifiche
select cron.schedule('kn-avvisi', '*/10 * * * *', $$select net.http_post(
  url := 'https://srkepkkkwrmutzcecrdw.supabase.co/functions/v1/killa-news-telefono',
  headers := '{"Content-Type":"application/json","apikey":"sb_publishable_ClseWP9hO4pS3DvRl1nC8g_hV0VYMrw","Authorization":"Bearer sb_publishable_ClseWP9hO4pS3DvRl1nC8g_hV0VYMrw"}'::jsonb,
  body := '{"azione":"avvisi_controlla"}'::jsonb, timeout_milliseconds := 60000)$$);

grant select, insert, update, delete on public.kn_avvisi to service_role;
grant select, insert, update, delete on public.kn_avvisi_stato to service_role;
