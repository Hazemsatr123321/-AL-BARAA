-- AL-BARAA migration 002: digital-signage ad system (tiles, single video screen, footer strip, playlists, statistics).
-- Run AFTER 001_core.sql (Supabase > SQL Editor). Idempotent.

-- ───────── ads: richer content model ─────────
alter table public.partner_ads
  add column if not exists media_type text not null default 'image' check (media_type in ('image','video','logo')),
  add column if not exists media_url text check (media_url is null or media_url ~* '^https?://'),
  add column if not exists poster_url text check (poster_url is null or poster_url ~* '^https?://'),
  add column if not exists logo_url text check (logo_url is null or logo_url ~* '^https?://'),
  add column if not exists cta_text text check (char_length(cta_text) <= 40),
  add column if not exists cta_url text check (cta_url is null or cta_url ~* '^https?://'),
  add column if not exists format text not null default 'wide' check (format in ('square','wide','tall','full')),
  add column if not exists layout text not null default 'media' check (layout in ('media','logo_info','media_cta','banner')),
  add column if not exists duration_seconds int check (duration_seconds between 3 and 120),   -- null = use the display's default for still images
  add column if not exists priority int not null default 0,
  add column if not exists show_in_tiles boolean not null default true,
  add column if not exists show_in_screen boolean not null default true,
  add column if not exists show_in_footer boolean not null default false,
  add column if not exists media_status text not null default 'ready' check (media_status in ('ready','uploading','invalid')),
  add column if not exists archived boolean not null default false;

-- an old row that only had image_url keeps working: the client falls back to image_url when media_url is empty.

drop policy if exists ads_public_read on public.partner_ads;
create policy ads_public_read on public.partner_ads for select to anon, authenticated
  using (active and not archived and media_status = 'ready' and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now()));
-- admins still see everything through ads_admin_all (policies are OR-ed).

-- ───────── playlists ─────────
create table if not exists public.ad_playlists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  loop boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.ad_playlist_items (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.ad_playlists(id) on delete cascade,
  ad_id uuid not null references public.partner_ads(id) on delete cascade,
  position int not null default 0,
  enabled boolean not null default true,
  unique (playlist_id, ad_id)
);
create index if not exists ad_playlist_items_pl_idx on public.ad_playlist_items (playlist_id, position);

alter table public.ad_playlists enable row level security;
alter table public.ad_playlist_items enable row level security;
drop policy if exists pl_read on public.ad_playlists;
create policy pl_read on public.ad_playlists for select to anon, authenticated using (active or public.has_perm('ads'));
drop policy if exists pl_write on public.ad_playlists;
create policy pl_write on public.ad_playlists for all to authenticated using (public.has_perm('ads')) with check (public.has_perm('ads'));
drop policy if exists pli_read on public.ad_playlist_items;
create policy pli_read on public.ad_playlist_items for select to anon, authenticated using (enabled or public.has_perm('ads'));
drop policy if exists pli_write on public.ad_playlist_items;
create policy pli_write on public.ad_playlist_items for all to authenticated using (public.has_perm('ads')) with check (public.has_perm('ads'));
revoke insert, update, delete on public.ad_playlists, public.ad_playlist_items from anon;

do $$ declare t text; begin
  foreach t in array array['ad_playlists','ad_playlist_items'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_trigger()', t);
  end loop;
end $$;

-- ───────── statistics ─────────
alter table public.ad_stats_daily
  add column if not exists starts bigint not null default 0,
  add column if not exists completes bigint not null default 0,
  add column if not exists skips bigint not null default 0,
  add column if not exists errors bigint not null default 0;

-- Per-playlist statistics (events of the single video screen carry the playlist they were played from).
create table if not exists public.playlist_stats_daily (
  playlist_id uuid not null references public.ad_playlists(id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Baghdad')::date,
  views bigint not null default 0, clicks bigint not null default 0, starts bigint not null default 0,
  completes bigint not null default 0, skips bigint not null default 0, errors bigint not null default 0,
  primary key (playlist_id, day)
);
alter table public.playlist_stats_daily enable row level security;
drop policy if exists plstats_read on public.playlist_stats_daily;
create policy plstats_read on public.playlist_stats_daily for select to authenticated using (public.has_perm('ads') or public.has_perm('stats'));
revoke all on public.playlist_stats_daily from anon;

-- Raw events only for de-duplication (kept 48 hours, see cleanup note below). No IP, no user agent.
create table if not exists public.ad_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ad_id uuid not null,
  kind text not null,
  placement text,
  session_hash text not null
);
create index if not exists ad_events_dedupe_idx on public.ad_events (ad_id, kind, session_hash, created_at desc);
alter table public.ad_events enable row level security;       -- no policies: only ad_event() (security definer) touches it
revoke all on public.ad_events from anon, authenticated;

drop function if exists public.ad_event(uuid, text);
drop function if exists public.ad_event(uuid, text, text, text);
create or replace function public.ad_event(p_ad uuid, p_kind text, p_placement text default null, p_session text default null, p_playlist uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare s text := md5(coalesce(p_session, '') || 'albaraa-ads'); win interval; d_day date := (now() at time zone 'Asia/Baghdad')::date; v int := 0; c int := 0; st int := 0; cp int := 0; sk int := 0; er int := 0;
begin
  if p_kind not in ('view','click','video_start','video_complete','video_skip','video_error') then return; end if;
  if p_placement is not null and p_placement !~ '^[a-z_]{1,20}$' then return; end if;
  if not exists (select 1 from public.partner_ads where id = p_ad and active and not archived) then return; end if;
  -- Natural de-duplication: a view/start counts once per visitor session per ad per 30 min, a click once per 5 s,
  -- a completion/skip only if that session started the video in the last 30 min and has not already completed/skipped it since.
  win := case p_kind when 'click' then interval '5 seconds' else interval '30 minutes' end;
  if exists (select 1 from public.ad_events where ad_id = p_ad and kind = p_kind and session_hash = s and created_at > now() - win) then return; end if;
  if p_kind in ('video_complete','video_skip') and not exists (select 1 from public.ad_events where ad_id = p_ad and kind = 'video_start' and session_hash = s and created_at > now() - interval '30 minutes') then return; end if;
  insert into public.ad_events(ad_id, kind, placement, session_hash) values (p_ad, p_kind, p_placement, s);
  delete from public.ad_events where created_at < now() - interval '48 hours' and random() < 0.02;   -- cheap opportunistic cleanup
  if p_kind = 'view' then v := 1; elsif p_kind = 'click' then c := 1; elsif p_kind = 'video_start' then st := 1; elsif p_kind = 'video_complete' then cp := 1; elsif p_kind = 'video_skip' then sk := 1; else er := 1; end if;
  update public.partner_ads set views = views + v, clicks = clicks + c where id = p_ad and (v + c) > 0;
  insert into public.ad_stats_daily(ad_id, day, views, clicks, starts, completes, skips, errors) values (p_ad, d_day, v, c, st, cp, sk, er)
  on conflict (ad_id, day) do update set views = ad_stats_daily.views + v, clicks = ad_stats_daily.clicks + c, starts = ad_stats_daily.starts + st,
    completes = ad_stats_daily.completes + cp, skips = ad_stats_daily.skips + sk, errors = ad_stats_daily.errors + er;
  if p_playlist is not null and exists (select 1 from public.ad_playlists where id = p_playlist) then
    insert into public.playlist_stats_daily(playlist_id, day, views, clicks, starts, completes, skips, errors) values (p_playlist, d_day, v, c, st, cp, sk, er)
    on conflict (playlist_id, day) do update set views = playlist_stats_daily.views + v, clicks = playlist_stats_daily.clicks + c, starts = playlist_stats_daily.starts + st,
      completes = playlist_stats_daily.completes + cp, skips = playlist_stats_daily.skips + sk, errors = playlist_stats_daily.errors + er;
  end if;
end $$;

-- Per-playlist report for a date range (admin with `ads` or `stats` permission).
create or replace function public.playlist_report(p_from date, p_to date) returns table(
  playlist_id uuid, name text, active boolean, loop boolean, items bigint,
  views bigint, clicks bigint, ctr numeric, video_starts bigint, video_completes bigint, completion_rate numeric, skips bigint, errors bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.has_perm('ads') or public.has_perm('stats')) then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select pl.id, pl.name, pl.active, pl.loop, (select count(*) from public.ad_playlist_items i where i.playlist_id = pl.id and i.enabled),
    coalesce(sum(d.views),0)::bigint, coalesce(sum(d.clicks),0)::bigint,
    case when coalesce(sum(d.views),0) > 0 then round(sum(d.clicks)::numeric * 100 / sum(d.views), 2) else 0 end,
    coalesce(sum(d.starts),0)::bigint, coalesce(sum(d.completes),0)::bigint,
    case when coalesce(sum(d.starts),0) > 0 then round(sum(d.completes)::numeric * 100 / sum(d.starts), 1) else 0 end,
    coalesce(sum(d.skips),0)::bigint, coalesce(sum(d.errors),0)::bigint
  from public.ad_playlists pl left join public.playlist_stats_daily d on d.playlist_id = pl.id and d.day between p_from and p_to
  group by pl.id order by coalesce(sum(d.views),0) desc, pl.created_at;
end $$;

-- Per-ad report for a date range (admin with `ads` or `stats` permission).
create or replace function public.ad_report(p_from date, p_to date) returns table(
  ad_id uuid, company text, title text, media_type text, active boolean, archived boolean, starts_at timestamptz, ends_at timestamptz,
  views bigint, clicks bigint, ctr numeric, video_starts bigint, video_completes bigint, completion_rate numeric, skips bigint, errors bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.has_perm('ads') or public.has_perm('stats')) then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select a.id, a.company, a.title, a.media_type, a.active, a.archived, a.starts_at, a.ends_at,
    coalesce(sum(d.views),0)::bigint, coalesce(sum(d.clicks),0)::bigint,
    case when coalesce(sum(d.views),0) > 0 then round(sum(d.clicks)::numeric * 100 / sum(d.views), 2) else 0 end,
    coalesce(sum(d.starts),0)::bigint, coalesce(sum(d.completes),0)::bigint,
    case when coalesce(sum(d.starts),0) > 0 then round(sum(d.completes)::numeric * 100 / sum(d.starts), 1) else 0 end,
    coalesce(sum(d.skips),0)::bigint, coalesce(sum(d.errors),0)::bigint
  from public.partner_ads a left join public.ad_stats_daily d on d.ad_id = a.id and d.day between p_from and p_to
  group by a.id order by coalesce(sum(d.views),0) desc, a.created_at desc;
end $$;

revoke execute on function public.ad_event(uuid,text,text,text,uuid), public.ad_report(date,date), public.playlist_report(date,date) from public, anon, authenticated;
grant execute on function public.ad_event(uuid,text,text,text,uuid) to anon, authenticated;
grant execute on function public.ad_report(date,date), public.playlist_report(date,date) to authenticated;

-- ───────── storage: images and videos ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ad-media', 'ad-media', true, 52428800, array['image/png','image/jpeg','image/webp','video/mp4','video/webm'])
on conflict (id) do update set public = true, file_size_limit = 52428800, allowed_mime_types = excluded.allowed_mime_types;
-- 50 MB is the per-file ceiling of Supabase's free plan; raise it in Settings > Storage if you upgrade.

drop policy if exists "ad media public read" on storage.objects;
create policy "ad media public read" on storage.objects for select to anon, authenticated using (bucket_id = 'ad-media');
drop policy if exists "ad media admin insert" on storage.objects;
create policy "ad media admin insert" on storage.objects for insert to authenticated with check (bucket_id = 'ad-media' and public.has_perm('ads'));
drop policy if exists "ad media admin update" on storage.objects;
create policy "ad media admin update" on storage.objects for update to authenticated using (bucket_id = 'ad-media' and public.has_perm('ads'));
drop policy if exists "ad media admin delete" on storage.objects;
create policy "ad media admin delete" on storage.objects for delete to authenticated using (bucket_id = 'ad-media' and public.has_perm('ads'));

-- ───────── default display settings (the admin changes these; no redeploy needed) ─────────
insert into public.site_settings(key, value, is_public) values
 ('ad_display', jsonb_build_object(
    'enabled', false, 'mode', 'tiles', 'motion', true, 'aspect', '16/9', 'background', 'blur',
    'tiles', jsonb_build_object('speed', 6, 'transition', 'coverflow', 'showLogo', true, 'showTitle', true, 'showDescription', true, 'showCta', true),
    'screen', jsonb_build_object('playlist_id', null, 'loop', true, 'imageSeconds', 8, 'transition', 'fade', 'showLogo', true, 'showTitle', true, 'showDescription', true, 'showCta', true),
    'footer', jsonb_build_object('enabled', false, 'speed', 5, 'transition', 'slide', 'showLogo', true, 'showTitle', true)), true)
on conflict (key) do nothing;
-- It ships OFF: nothing is shown until the admin turns the ads section on and adds real ads.

-- Optional housekeeping (Supabase > Database > Extensions > pg_cron): delete from public.site_events where created_at < now() - interval '400 days';
