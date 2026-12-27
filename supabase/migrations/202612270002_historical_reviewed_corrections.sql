revoke insert,update on public.historical_public_aliases from authenticated;
create unique index historical_alias_case_unique on public.historical_public_aliases(division,lower(trim(alias)));
create or replace function public.apply_historical_import(batch_id bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.historical_import_queue%rowtype; item jsonb; cols text; vals text; cnt int; inserted int:=0; skipped int:=0; season int; target text; pk text[]; pred text; assignments text; before_row jsonb; after_row jsonb; audit jsonb:='[]'::jsonb;
begin
 if auth.uid() is null or not public.has_role('admin') then raise exception 'Admin required' using errcode='42501'; end if;
 select * into b from public.historical_import_queue where id=batch_id for update;
 if not found or b.status<>'pending' then raise exception 'Batch unavailable'; end if;
 target:=b.target_table;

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
   if b.mode='correction' then
    pk:=case when target like 'academy_%' then array['academy_season'] else array['season_number'] end ||
      case when target like '%standings' then array['competition','position'] when target like '%sessions' then array['round_number','session_type'] else array['round_number','session_type','source_row'] end;
    if exists(select 1 from unnest(pk) k where not(item ? k) or item->k='null'::jsonb) then raise exception 'Missing primary key'; end if;
    select string_agg(format('t.%I = r.%I',k,k),' and ') into pred from unnest(pk) k;
    select string_agg(format('%I = r.%I',k,k),',') into assignments from jsonb_object_keys(item) k where not(k=any(pk));
    if assignments is null then raise exception 'No correction fields'; end if;
    execute format('select to_jsonb(t) from public.%I t, jsonb_populate_record(null::public.%I,$1) r where %s for update of t',target,target,pred) into before_row using item;
    if before_row is null then raise exception 'Correction target not found'; end if;
    execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I,$1) r where %s returning to_jsonb(t)',target,assignments,target,pred) into after_row using item;
    cnt:=1; audit:=audit||jsonb_build_array(jsonb_build_object('before',before_row,'after',after_row));
   else
    if target like '%results' and nullif(trim(item->>'driver_name'),'') is not null then
     execute format('select count(*) from public.%I t, jsonb_populate_record(null::public.%I,$1) r where t.%I=r.%I and t.round_number=r.round_number and t.session_type=r.session_type and lower(trim(t.driver_name))=lower(trim(r.driver_name))',target,target,case when target like 'academy_%' then 'academy_season' else 'season_number' end,case when target like 'academy_%' then 'academy_season' else 'season_number' end) into cnt using item;
     if cnt>0 then skipped:=skipped+1; continue; end if;
    end if;
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I,$1) r on conflict do nothing',target,cols,vals,target) using item;
    get diagnostics cnt=row_count;
   end if;
  end if;
  inserted:=inserted+cnt; skipped:=skipped+(1-cnt);
 end loop;
 update public.historical_import_queue set status='applied',applied_at=now(),applied_by=auth.uid(),result=jsonb_build_object('inserted_or_corrected',inserted,'skipped',skipped,'corrections',audit) where id=batch_id;
 return jsonb_build_object('inserted_or_corrected',inserted,'skipped',skipped,'corrections',audit);
end $$;

revoke all on function public.apply_historical_import(bigint) from public,anon;
grant execute on function public.apply_historical_import(bigint) to authenticated;