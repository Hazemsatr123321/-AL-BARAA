-- Allow an ads editor to publish display settings and manage sponsor visibility.
-- Existing installations should run this migration after 002_ads_signage.sql.
drop policy if exists settings_write on public.site_settings;
create policy settings_write on public.site_settings for all to authenticated
  using (public.has_perm('settings') or (key = 'notice' and public.has_perm('notice')) or (key in ('ads','ad_display','sponsors') and public.has_perm('ads')))
  with check (public.has_perm('settings') or (key = 'notice' and public.has_perm('notice')) or (key in ('ads','ad_display','sponsors') and public.has_perm('ads')));
