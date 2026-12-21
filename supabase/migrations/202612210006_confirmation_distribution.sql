-- Include the self-reported basis breakdown before pagination. Preserve the existing RPC and grants.
create or replace function public.review_feed(p_slug text,p_basis text,p_year integer,p_season text,p_cause text,p_sort text,p_offset integer,p_limit integer)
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
  ), basis_counts as (select basis, count(*) as n from filtered group by basis),
  season_counts as (select season as name,count(*) as count from filtered where season is not null group by season)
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
      'basis_counts',coalesce((select jsonb_object_agg(basis,n) from basis_counts),'{}'::jsonb),
      'metrics',(select jsonb_object_agg(metric,metric_stats) from metrics),
      'duration',(select jsonb_build_object('count',count(days),'average',round(avg(days),1)) from filtered where duration='days'),
      'symptoms',jsonb_build_object('count',(select count(*) from filtered where symptom_answered),
        'tags',coalesce((select jsonb_agg(to_jsonb(symptom_counts) order by count desc,name) from symptom_counts),'[]'::jsonb)),
      'seasons',coalesce((select jsonb_agg(to_jsonb(season_counts) order by name) from season_counts),'[]'::jsonb)))
$$;
