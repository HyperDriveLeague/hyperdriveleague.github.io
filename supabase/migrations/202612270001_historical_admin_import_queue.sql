create table public.historical_public_aliases (
 division text not null check(division in ('hyperdrive','academy')),
 alias text not null check(length(trim(alias))>0),
 canonical_name text not null check(length(trim(canonical_name))>0),
 evidence text not null check(length(trim(evidence))>0),
 primary key(division,alias)
);
alter table public.historical_public_aliases enable row level security;
revoke all on public.historical_public_aliases from anon,authenticated;
grant select on public.historical_public_aliases to anon,authenticated;
grant insert,update on public.historical_public_aliases to authenticated;
create policy archive_alias_read on public.historical_public_aliases for select using(true);
create policy archive_alias_admin on public.historical_public_aliases for insert to authenticated with check(public.has_role('admin'));
create policy archive_alias_admin_update on public.historical_public_aliases for update to authenticated using(public.has_role('admin')) with check(public.has_role('admin'));
create table public.historical_import_queue (
 id bigint generated always as identity primary key,
 created_at timestamptz not null default now(), created_by uuid not null default auth.uid(),
 target_table text not null check(target_table in ('historical_final_standings','historical_race_sessions','historical_race_results','academy_historical_standings','academy_historical_sessions','academy_historical_results','historical_public_aliases')),
 mode text not null check(mode in ('insert','correction')),
 source text not null check(length(trim(source))>0),
 payload jsonb not null check(jsonb_typeof(payload)='array' and jsonb_array_length(payload) between 1 and 500),
 status text not null default 'pending' check(status in ('pending','applied','rejected')),
 applied_at timestamptz, applied_by uuid,
 result jsonb
);
alter table public.historical_import_queue enable row level security;
revoke all on public.historical_import_queue from anon,authenticated;
grant select,insert on public.historical_import_queue to authenticated;
grant usage on sequence public.historical_import_queue_id_seq to authenticated;
create policy archive_queue_read on public.historical_import_queue for select to authenticated using(public.has_role('admin'));
create policy archive_queue_insert on public.historical_import_queue for insert to authenticated with check(public.has_role('admin') and created_by=auth.uid() and status='pending' and applied_at is null and applied_by is null and result is null);
alter table public.academy_historical_sessions drop constraint academy_historical_sessions_academy_season_check, add constraint academy_historical_sessions_academy_season_check check(academy_season between 1 and 5 or academy_season>=7);
alter table public.academy_historical_standings drop constraint academy_historical_standings_academy_season_check, add constraint academy_historical_standings_academy_season_check check(academy_season between 1 and 5 or academy_season>=7);
create function public.apply_historical_import(batch_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.historical_import_queue%rowtype; item jsonb; cols text; vals text; cnt int; inserted int:=0; skipped int:=0; season int; target text;
begin
 if auth.uid() is null or not public.has_role('admin') then raise exception 'Admin required' using errcode='42501'; end if;
 select * into b from public.historical_import_queue where id=batch_id for update;
 if not found or b.status<>'pending' then raise exception 'Batch unavailable'; end if;
 target:=b.target_table;
 if b.mode='correction' and target<>'historical_public_aliases' then raise exception 'Existing official rows require documented review; automatic replacement disabled'; end if;
 for item in select value from jsonb_array_elements(b.payload) loop
  if jsonb_typeof(item)<>'object' then raise exception 'Invalid row'; end if;
  if target='historical_public_aliases' then
   insert into public.historical_public_aliases(division,alias,canonical_name,evidence) values(item->>'division',item->>'alias',item->>'canonical_name',item->>'evidence')
   on conflict(division,alias) do update set canonical_name=excluded.canonical_name,evidence=excluded.evidence where b.mode='correction';
   get diagnostics cnt=row_count;
  else
   if target like 'academy_%' then season:=(item->>'academy_season')::int+2; if item ? 'season_number' then raise exception 'Use academy_season only'; end if;
   else season:=(item->>'season_number')::int; end if;
   if season is null or season<1 or season=8 then raise exception 'Invalid season or protected T8'; end if;
   if exists(select 1 from jsonb_object_keys(item) k where k in ('driver_id','team_id') or not exists(select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=target and c.column_name=k and c.is_generated='NEVER')) then raise exception 'Invalid column'; end if;
   select string_agg(format('%I',k),',' order by k),string_agg(format('r.%I',k),',' order by k) into cols,vals from jsonb_object_keys(item) k;
   if cols is null then raise exception 'Empty row'; end if;
   execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I,$1) r on conflict do nothing',target,cols,vals,target) using item;
   get diagnostics cnt=row_count;
  end if;
  inserted:=inserted+cnt; skipped:=skipped+(1-cnt);
 end loop;
 update public.historical_import_queue set status='applied',applied_at=now(),applied_by=auth.uid(),result=jsonb_build_object('inserted',inserted,'skipped',skipped) where id=batch_id;
 return jsonb_build_object('inserted',inserted,'skipped',skipped);
end $$;
revoke all on function public.apply_historical_import(bigint) from public,anon;
grant execute on function public.apply_historical_import(bigint) to authenticated;