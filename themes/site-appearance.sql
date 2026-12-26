create table public.site_appearance (
  id smallint primary key default 1 check (id=1),
  theme text not null check (theme in ('principal','vice'))
);
alter table public.site_appearance enable row level security;
revoke all on public.site_appearance from anon, authenticated;
grant select on public.site_appearance to anon, authenticated;
grant update(theme) on public.site_appearance to authenticated;
create policy "Public can read the visual theme" on public.site_appearance for select to anon, authenticated using (true);
create policy "Only league admins can change the theme" on public.site_appearance for update to authenticated using ((select public.has_role('admin'))) with check ((select public.has_role('admin')));
insert into public.site_appearance(id,theme) values (1,'vice');