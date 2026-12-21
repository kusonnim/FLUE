create view public.cause_directory with (security_barrier = true) as
  select slug,name,kind,aliases,source_url,checked_on from flue.causes where published;
create view public.symptom_directory with (security_barrier = true) as
  select s.slug,s.name,coalesce(array_agg(c.slug order by c.name) filter(where c.slug is not null),'{}') as conditions
  from flue.symptoms s left join flue.condition_symptoms l on l.symptom_slug=s.slug
  left join flue.conditions c on c.slug=l.condition_slug and c.published group by s.slug;
create view public.condition_directory with (security_barrier = true) as
  select c.slug,c.name,c.category,c.kind,c.aliases,c.code,c.code_system,c.code_version,
    coalesce(v.source_url,c.source_url) as source_url, coalesce(v.checked_on,c.checked_on) as checked_on,v.overview,
    coalesce(r.review_count,0) as review_count, r.latest,
    jsonb_build_object('overall',r.overall,'pain',r.pain,'disruption',r.disruption,'recovery',r.recovery,'repeat',r.repeat) as averages,
    coalesce(link.causes,'[]'::jsonb) as causes
  from flue.conditions c
  left join flue.health_versions v on v.condition_slug=c.slug and v.state='published'
  left join (
    select condition_slug,count(*) as review_count,max(created_at) as latest,
      avg(overall) as overall,avg(pain) as pain,avg(disruption) as disruption,avg(recovery) as recovery,avg(repeat) as repeat
      from flue.reviews where state='published' group by condition_slug
  ) r on r.condition_slug=c.slug
  left join lateral (
    select jsonb_agg(jsonb_build_object('slug',a.slug,'name',a.name) order by a.name,a.slug) as causes
      from flue.condition_causes ca join flue.causes a on a.slug=ca.cause_slug and a.published
      where ca.condition_slug=c.slug
  ) link on true where c.published;
create view public.shop_catalog with (security_barrier = true) as
  select slug,name,description,price,kind from flue.shop_items where active;
create view public.notice_board with (security_barrier = true) as
  select slug,title,body,published_at from flue.notices where published_at <= now();

revoke all on public.cause_directory,public.symptom_directory,public.condition_directory,public.shop_catalog,public.notice_board from public,anon,authenticated;
grant select on public.cause_directory,public.symptom_directory,public.condition_directory,public.shop_catalog,public.notice_board to anon,authenticated;

create function flue.normalized(p_value text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(lower(normalize(coalesce(p_value,''), NFKC)),'[^[:alnum:]가-힣]+','','g')
$$;

create function public.search_conditions(p_query text,p_category text,p_kind text,p_cause text,p_min integer,p_sort text,p_offset integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with term as (select flue.normalized(left(p_query,100)) as q),
  matched as (
    select d.*, relevance.rank from public.condition_directory d cross join term t
    cross join lateral (
      select max(case when flue.normalized(name)=t.q then 2 when strpos(flue.normalized(name),t.q)>0 then 1 else 0 end) as rank
      from (select unnest(array[d.name,d.code] || d.aliases) as name
        union all select unnest(array[a.name] || a.aliases) from flue.condition_causes l
        join flue.causes a on a.slug=l.cause_slug and a.published where l.condition_slug=d.slug) names
    ) relevance
    where (t.q='' or relevance.rank>0) and (p_category='' or d.category=p_category) and (p_kind='' or d.kind=p_kind)
      and (p_cause='' or d.causes @> jsonb_build_array(jsonb_build_object('slug',p_cause))) and d.review_count>=greatest(0,p_min)
  ), ranked as (
    select matched.*,row_number() over(order by
      case when p_sort='' then rank end desc nulls last,
      case when p_sort='count' then review_count end desc nulls last,
      case when p_sort='latest' then latest end desc nulls last,
      case when p_sort='overall' then (averages->>'overall')::numeric end asc nulls last,
      case when p_sort in ('pain','disruption','recovery','repeat') then (averages->>p_sort)::numeric end desc nulls last,
      slug) as row_number from matched
  )
  select jsonb_build_object('total',(select count(*) from matched),
    'items',coalesce((select jsonb_agg(to_jsonb(ranked)-'rank'-'row_number' order by row_number) from ranked
      where row_number > greatest(0,p_offset) and row_number <= greatest(0,p_offset)::bigint+10),'[]'::jsonb))
$$;

create function public.review_feed(p_slug text,p_basis text,p_year integer,p_season text,p_cause text,p_sort text,p_offset integer,p_limit integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with published as (
    select r.*,c.name as condition_name,ca.name as cause_name,p.nickname,p.cosmetic
      from flue.reviews r join flue.conditions c on c.slug=r.condition_slug and c.published
      join flue.profiles p on p.id=r.user_id left join flue.causes ca on ca.slug=r.cause_slug and ca.published
      where r.state='published' and (p_slug='' or r.condition_slug=p_slug)
  ), filtered as (
    select * from published where (p_basis='' or (p_basis='clinician_or_lab' and basis in ('clinician','lab')) or basis=p_basis)
      and (p_year is null or year=p_year) and (p_season='' or season=p_season)
      and (p_cause='' or (cause_name is not null and cause_slug=p_cause))
  ), tagged as (
    select t.review_id,jsonb_agg(s.name order by s.name) as names from flue.review_symptoms t
      join flue.symptoms s on s.slug=t.symptom_slug join filtered f on f.id=t.review_id group by t.review_id
  ), page as (
    select f.*,t.names,likes.helpful,likes.reacted from filtered f left join tagged t on t.review_id=f.id
    cross join lateral (select count(*) as helpful, coalesce(bool_or(x.user_id=(select auth.uid())),false) as reacted
      from flue.reactions x where x.review_id=f.id) likes
    order by case when p_sort='helpful' then likes.helpful end desc nulls last, f.created_at desc, f.id
    limit least(20,greatest(1,p_limit)) offset greatest(0,p_offset)
  ), scoring as (
    select m.metric,m.value from filtered f cross join lateral (values
      ('overall',f.overall),('pain',f.pain),('disruption',f.disruption),('recovery',f.recovery),('repeat',f.repeat)) m(metric,value)
  ), metrics as (
    select k.metric,jsonb_build_object('count',count(s.value),'average',round(avg(s.value),1),
      'bins',jsonb_build_array(count(*) filter(where value=1),count(*) filter(where value=2),count(*) filter(where value=3),
        count(*) filter(where value=4),count(*) filter(where value=5))) as metric_stats
    from (values ('overall'),('pain'),('disruption'),('recovery'),('repeat')) k(metric) left join scoring s on s.metric=k.metric group by k.metric
  ), symptom_counts as (
    select s.name,count(*) as count from filtered f join flue.review_symptoms t on t.review_id=f.id
      join flue.symptoms s on s.slug=t.symptom_slug where f.symptom_answered group by s.name
  ), season_counts as (select season as name,count(*) as count from filtered where season is not null group by season)
  select jsonb_build_object(
    'reviews',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'slug',condition_slug,'condition_name',condition_name,'created_at',created_at,'body',body,
      'author',case when anonymous then '익명' else nickname end,'cosmetic',case when not anonymous then cosmetic end,
      'basis',basis,'cause',cause_name,'cause_slug',case when cause_name is not null then cause_slug end,
      'year',year,'season',season,'duration',duration,'days',days,'symptoms',coalesce(names,'[]'::jsonb),'symptom_answered',symptom_answered,
      'scores',jsonb_build_object('overall',overall,'pain',pain,'disruption',disruption,'recovery',recovery,'repeat',repeat),
      'helpful',helpful,'reacted',reacted,'mine',coalesce(user_id=(select auth.uid()),false),'anonymous',anonymous)
      order by case when p_sort='helpful' then helpful end desc nulls last,created_at desc,id) from page),'[]'::jsonb),
    'stats',jsonb_build_object('total',(select count(*) from published),'included',(select count(*) from filtered),
      'metrics',(select jsonb_object_agg(metric,metric_stats) from metrics),
      'duration',(select jsonb_build_object('count',count(days),'average',round(avg(days),1)) from filtered where duration='days'),
      'symptoms',jsonb_build_object('count',(select count(*) from filtered where symptom_answered),
        'tags',coalesce((select jsonb_agg(to_jsonb(symptom_counts) order by count desc,name) from symptom_counts),'[]'::jsonb)),
      'seasons',coalesce((select jsonb_agg(to_jsonb(season_counts) order by name) from season_counts),'[]'::jsonb)))
$$;

revoke all on function public.search_conditions(text,text,text,text,integer,text,integer),public.review_feed(text,text,integer,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.search_conditions(text,text,text,text,integer,text,integer),public.review_feed(text,text,integer,text,text,text,integer,integer) to anon,authenticated;
