-- AL-BARAA (البراء) database schema for Supabase (PostgreSQL).
-- Run once in: Supabase Dashboard > SQL Editor > New query > paste > Run. Safe to run again (idempotent).
-- Security model: the browser only ever holds the PUBLISHABLE key. Everything below is protected by Row Level Security (RLS):
--   * visitors (role anon) can only read published/active public content and call three narrow functions
--     (track_event, ad_event, submit_contact);
--   * admins sign in with Supabase Auth and must also be listed in public.admin_users;
--   * no service-role key is needed or used by the website.

create extension if not exists pgcrypto;

-- ───────────────────────── admins and permissions ─────────────────────────
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role in ('owner','admin','editor')),
  -- editors get only these areas: ads, notice, tools, pages, templates, settings, messages, stats
  permissions text[] not null default '{}',
  created_at timestamptz not null default now()
);

create or replace function public.admin_role() returns text
language sql stable security definer set search_path = public as
$$ select role from public.admin_users where user_id = auth.uid() $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.admin_users where user_id = auth.uid()) $$;

-- owner and admin: everything. editor: only the listed areas.
create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select role in ('owner','admin') or p = any(permissions) from public.admin_users where user_id = auth.uid()), false) $$;

-- ───────────────────────── content tables ─────────────────────────
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default true,   -- false = readable by admins only
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

create table if not exists public.site_pages (
  slug text not null check (slug in ('about','contact','privacy','terms')),
  locale text not null check (locale ~ '^[a-z]{2,3}$'),
  title text,
  body text,                       -- "## Heading" lines and blank-line separated paragraphs (no HTML)
  published boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (slug, locale)
);

create table if not exists public.partner_ads (
  id uuid primary key default gen_random_uuid(),
  company text not null check (char_length(company) between 1 and 100),
  title text not null check (char_length(title) between 1 and 150),
  description text check (char_length(description) <= 400),
  image_url text check (image_url is null or image_url ~* '^https?://'),
  link_url text not null check (link_url ~* '^https?://'),
  placement text not null default 'home',
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  sort_order int not null default 0,
  views bigint not null default 0,
  clicks bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.ad_stats_daily (
  ad_id uuid not null references public.partner_ads(id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Baghdad')::date,
  views bigint not null default 0,
  clicks bigint not null default 0,
  primary key (ad_id, day)
);

create table if not exists public.tool_overrides (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  enabled boolean not null default true,
  name text, description text, category text,
  featured boolean not null default false,
  show_on_home boolean not null default true,
  sort_order int,
  is_free boolean not null default true,
  needs_service boolean not null default false,   -- needs an external service, API key or payment
  note text,
  updated_at timestamptz not null default now()
);

create table if not exists public.office_templates (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  title text not null,
  description text,
  body text,                       -- template text with {{placeholders}}
  image_url text check (image_url is null or image_url ~* '^https?://'),
  featured boolean not null default false,
  active boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.site_events (       -- first-party page views: no cookies, no IP, no file data
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path text not null,
  locale text,
  tool text,
  session_hash text
);
create index if not exists site_events_created_idx on public.site_events (created_at desc);
create index if not exists site_events_tool_idx on public.site_events (tool) where tool is not null;

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null, email text not null, phone text, subject text not null, message text not null,
  locale text, sender_hash text,
  status text not null default 'new' check (status in ('new','read','replied','spam'))
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid, email text, action text not null, entity text not null, entity_id text, details jsonb
);

-- ───────────────────────── audit trigger (admin actions) ─────────────────────────
create or replace function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid text; row jsonb;
begin
  row := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  rid := coalesce(row->>'id', row->>'slug', row->>'key', row->>'user_id');
  insert into public.audit_log(user_id, email, action, entity, entity_id, details)
  values (auth.uid(), auth.jwt()->>'email', tg_op, tg_table_name, rid,
          case when tg_table_name = 'site_settings' then jsonb_build_object('key', row->>'key') else null end);
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['site_settings','site_pages','partner_ads','tool_overrides','office_templates','admin_users'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_trigger()', t);
  end loop;
end $$;

-- ───────────────────────── Row Level Security ─────────────────────────
alter table public.admin_users      enable row level security;
alter table public.site_settings    enable row level security;
alter table public.site_pages       enable row level security;
alter table public.partner_ads      enable row level security;
alter table public.ad_stats_daily   enable row level security;
alter table public.tool_overrides   enable row level security;
alter table public.office_templates enable row level security;
alter table public.site_events      enable row level security;
alter table public.contact_messages enable row level security;
alter table public.audit_log        enable row level security;

-- admin_users: a signed-in user may read only their own row (so the panel knows their role). Changes go through
-- add_admin/remove_admin below (owner only); there is deliberately no insert/update/delete policy.
drop policy if exists admin_self_read on public.admin_users;
create policy admin_self_read on public.admin_users for select to authenticated using (user_id = auth.uid());

drop policy if exists settings_public_read on public.site_settings;
create policy settings_public_read on public.site_settings for select to anon, authenticated using (is_public or public.has_perm('settings'));
drop policy if exists settings_write on public.site_settings;
create policy settings_write on public.site_settings for all to authenticated using (public.has_perm('settings') or (key = 'notice' and public.has_perm('notice')) or (key in ('ads','ad_display','sponsors') and public.has_perm('ads')))
  with check (public.has_perm('settings') or (key = 'notice' and public.has_perm('notice')) or (key in ('ads','ad_display','sponsors') and public.has_perm('ads')));

drop policy if exists pages_public_read on public.site_pages;
create policy pages_public_read on public.site_pages for select to anon, authenticated using (published or public.has_perm('pages'));
drop policy if exists pages_write on public.site_pages;
create policy pages_write on public.site_pages for all to authenticated using (public.has_perm('pages')) with check (public.has_perm('pages'));

drop policy if exists ads_public_read on public.partner_ads;
create policy ads_public_read on public.partner_ads for select to anon
  using (active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now()));
drop policy if exists ads_admin_all on public.partner_ads;
create policy ads_admin_all on public.partner_ads for all to authenticated using (public.has_perm('ads')) with check (public.has_perm('ads'));

drop policy if exists adstats_read on public.ad_stats_daily;
create policy adstats_read on public.ad_stats_daily for select to authenticated using (public.has_perm('ads') or public.has_perm('stats'));

drop policy if exists tools_public_read on public.tool_overrides;
create policy tools_public_read on public.tool_overrides for select to anon, authenticated using (true);
drop policy if exists tools_write on public.tool_overrides;
create policy tools_write on public.tool_overrides for all to authenticated using (public.has_perm('tools')) with check (public.has_perm('tools'));

drop policy if exists templates_public_read on public.office_templates;
create policy templates_public_read on public.office_templates for select to anon, authenticated using (active or public.has_perm('templates'));
drop policy if exists templates_write on public.office_templates;
create policy templates_write on public.office_templates for all to authenticated using (public.has_perm('templates')) with check (public.has_perm('templates'));

drop policy if exists events_read on public.site_events;
create policy events_read on public.site_events for select to authenticated using (public.has_perm('stats'));   -- no insert policy: inserts only via track_event()

drop policy if exists messages_admin on public.contact_messages;
create policy messages_admin on public.contact_messages for all to authenticated using (public.has_perm('messages')) with check (public.has_perm('messages'));  -- visitors insert only via submit_contact()

drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated using (public.admin_role() in ('owner','admin'));

-- Tighten table privileges as a second layer behind RLS.
revoke all on public.admin_users, public.site_events, public.contact_messages, public.audit_log, public.ad_stats_daily from anon;
revoke insert, update, delete on public.site_settings, public.site_pages, public.partner_ads, public.tool_overrides, public.office_templates from anon;
revoke update, delete, insert on public.admin_users from authenticated;

-- ───────────────────────── public functions (the only write paths for visitors) ─────────────────────────
create or replace function public.track_event(p_path text, p_locale text, p_tool text, p_session text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_path is null or p_path !~ '^/[A-Za-z0-9/_\-.]{0,198}$' then return; end if;
  insert into public.site_events(path, locale, tool, session_hash)
  values (p_path, left(p_locale, 8), nullif(left(p_tool, 80), ''), md5(coalesce(p_session,'') || 'albaraa'));
end $$;

create or replace function public.ad_event(p_ad uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('view','click') then return; end if;
  if not exists (select 1 from public.partner_ads where id = p_ad and active) then return; end if;
  if p_kind = 'view' then update public.partner_ads set views = views + 1 where id = p_ad;
  else update public.partner_ads set clicks = clicks + 1 where id = p_ad; end if;
  insert into public.ad_stats_daily(ad_id, day, views, clicks)
  values (p_ad, (now() at time zone 'Asia/Baghdad')::date, (p_kind = 'view')::int, (p_kind = 'click')::int)
  on conflict (ad_id, day) do update set views = ad_stats_daily.views + excluded.views, clicks = ad_stats_daily.clicks + excluded.clicks;
end $$;

-- Contact form: validates again on the server and limits each sender (hashed IP + email) to 5 messages per hour.
create or replace function public.submit_contact(p_name text, p_email text, p_phone text, p_subject text, p_message text, p_locale text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h text; n int;
begin
  if char_length(trim(coalesce(p_name,''))) not between 2 and 100
     or p_email !~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or char_length(p_email) > 200
     or char_length(trim(coalesce(p_subject,''))) not between 3 and 150
     or char_length(trim(coalesce(p_message,''))) not between 10 and 4000
     or (p_phone is not null and p_phone !~ '^[+0-9 ()\-]{7,20}$') then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  h := md5(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', '') || lower(p_email) || 'albaraa');
  select count(*) into n from public.contact_messages where sender_hash = h and created_at > now() - interval '1 hour';
  if n >= 5 then raise exception 'rate limit' using errcode = '54000'; end if;
  insert into public.contact_messages(name, email, phone, subject, message, locale, sender_hash)
  values (trim(p_name), lower(trim(p_email)), nullif(trim(p_phone), ''), trim(p_subject), trim(p_message), left(p_locale, 8), h);
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── admin functions ─────────────────────────
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tz text := 'Asia/Baghdad'; d0 timestamptz := date_trunc('day', now() at time zone tz) at time zone tz; r jsonb;
begin
  if not public.has_perm('stats') then raise exception 'not allowed' using errcode = '42501'; end if;
  select jsonb_build_object(
    'visitors_today',  (select count(distinct session_hash) from site_events where created_at >= d0),
    'visitors_week',   (select count(distinct session_hash) from site_events where created_at >= d0 - interval '6 days'),
    'visitors_month',  (select count(distinct session_hash) from site_events where created_at >= d0 - interval '29 days'),
    'pageviews_total', (select count(*) from site_events),
    'pageviews_today', (select count(*) from site_events where created_at >= d0),
    'unique_total',    (select count(distinct session_hash) from site_events),
    'top_tools', coalesce((select jsonb_agg(x) from (select tool as slug, count(*) as n from site_events where tool is not null and created_at >= d0 - interval '29 days' group by tool order by n desc limit 20) x), '[]'),
    'top_pages', coalesce((select jsonb_agg(x) from (select path, count(*) as n from site_events where created_at >= d0 - interval '29 days' group by path order by n desc limit 20) x), '[]'),
    'ads_active', (select count(*) from partner_ads where active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now())),
    'ad_views', (select coalesce(sum(views),0) from partner_ads),
    'ad_clicks', (select coalesce(sum(clicks),0) from partner_ads),
    'tool_counts_30d', coalesce((select jsonb_object_agg(tool, n) from (select tool, count(*) n from site_events where tool is not null and created_at >= d0 - interval '29 days' group by tool) y), '{}')
  ) into r;
  return r;
end $$;

create or replace function public.list_admins() returns table(user_id uuid, email text, role text, permissions text[])
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if public.admin_role() <> 'owner' then raise exception 'owner only' using errcode = '42501'; end if;
  return query select a.user_id, u.email::text, a.role, a.permissions from public.admin_users a join auth.users u on u.id = a.user_id order by a.created_at;
end $$;

-- The user must first exist in Supabase Auth (Dashboard > Authentication > Users > Add user).
create or replace function public.add_admin(p_email text, p_role text, p_perms text[]) returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid;
begin
  if public.admin_role() <> 'owner' then raise exception 'owner only' using errcode = '42501'; end if;
  if p_role not in ('admin','editor') then raise exception 'role must be admin or editor'; end if;
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then raise exception 'user not found: create the user in Supabase Auth first'; end if;
  insert into public.admin_users(user_id, role, permissions) values (uid, p_role, coalesce(p_perms, '{}'))
  on conflict (user_id) do update set role = excluded.role, permissions = excluded.permissions
  where public.admin_users.role <> 'owner';
end $$;

create or replace function public.remove_admin(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.admin_role() <> 'owner' then raise exception 'owner only' using errcode = '42501'; end if;
  delete from public.admin_users where user_id = p_user and role <> 'owner';
end $$;

-- Function privileges: nothing is executable by default; grant exactly what is needed.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.track_event(text,text,text,text), public.ad_event(uuid,text), public.submit_contact(text,text,text,text,text,text) to anon, authenticated;
-- has_perm/admin_role are used inside the public-read policies, so anon needs to run them (they return false/null for anon).
grant execute on function public.has_perm(text), public.admin_role() to anon;
grant execute on function public.is_admin(), public.admin_role(), public.has_perm(text), public.admin_stats(), public.list_admins(), public.add_admin(text,text,text[]), public.remove_admin(uuid) to authenticated;

-- ───────────────────────── Storage: ad images ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ad-images', 'ad-images', true, 2097152, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "ad images public read" on storage.objects;
create policy "ad images public read" on storage.objects for select to anon, authenticated using (bucket_id = 'ad-images');
drop policy if exists "ad images admin write" on storage.objects;
create policy "ad images admin write" on storage.objects for insert to authenticated with check (bucket_id = 'ad-images' and public.has_perm('ads'));
drop policy if exists "ad images admin update" on storage.objects;
create policy "ad images admin update" on storage.objects for update to authenticated using (bucket_id = 'ad-images' and public.has_perm('ads'));
drop policy if exists "ad images admin delete" on storage.objects;
create policy "ad images admin delete" on storage.objects for delete to authenticated using (bucket_id = 'ad-images' and public.has_perm('ads'));

-- ───────────────────────── First owner (run AFTER creating your user in Authentication > Users) ─────────────────────────
--   insert into public.admin_users (user_id, role)
--   select id, 'owner' from auth.users where email = 'YOUR-EMAIL@example.com';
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
