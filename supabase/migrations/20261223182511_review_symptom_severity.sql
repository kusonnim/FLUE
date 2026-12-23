-- Optional self-reported symptom intensity. No default or backfill.
-- Existing grants, RLS and the deletion paths for review_symptoms remain in force.
alter table flue.review_symptoms add column severity smallint check (severity between 1 and 5);

create or replace function public.save_review(p_id uuid,p_slug text,p_values jsonb,p_edit boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := flue.member(); old_review flue.reviews; v flue.reviews; tags text[];
  ratings jsonb := coalesce(p_values->'symptom_severities', '{}'::jsonb);
begin
  if not exists(select 1 from flue.conditions where slug=p_slug and published) then raise exception 'condition_unavailable'; end if;
  select * into old_review from flue.reviews where id=p_id;
  if old_review.id is not null and (old_review.user_id<>u or old_review.condition_slug<>p_slug or old_review.state<>'published') then
    raise exception 'review_unavailable' using errcode='42501';
  end if;
  if old_review.id is not null and not p_edit then return p_id; end if;
  if old_review.id is null and p_edit then raise exception 'review_unavailable'; end if;
  if p_values->>'attest' is distinct from 'true' then raise exception 'attestation_required'; end if;
  if old_review.id is null and (select count(*) from flue.reviews where user_id=u and created_at>now()-interval '1 day')>=5 then
    raise exception 'daily_limit';
  end if;
  v := jsonb_populate_record(null::flue.reviews,p_values);
  if v.year>extract(year from current_date) then raise exception 'invalid_year'; end if;
  if v.cause_slug is not null and not exists(select 1 from flue.causes where slug=v.cause_slug and published) then raise exception 'invalid_cause'; end if;
  v.body := btrim(v.body);
  if exists(select 1 from flue.reviews where user_id=u and condition_slug=p_slug and state='published' and id<>p_id and body=v.body) then
    raise exception 'duplicate_review';
  end if;
  if jsonb_typeof(coalesce(p_values->'symptoms','[]')) <> 'array' or jsonb_typeof(ratings) <> 'object' then
    raise exception 'invalid_symptoms';
  end if;
  if jsonb_array_length(p_values->'symptoms') > 10 or exists (
    select from jsonb_array_elements(p_values->'symptoms') x where jsonb_typeof(x) <> 'string'
  ) then raise exception 'invalid_symptoms'; end if;
  tags := array(select jsonb_array_elements_text(p_values->'symptoms'));
  if cardinality(tags)<>(select count(distinct tag) from unnest(tags) tag) or (cardinality(tags)>0 and v.symptom_answered is distinct from true) then raise exception 'invalid_symptoms'; end if;
  if exists(select 1 from unnest(tags) as t(slug) where not exists(select 1 from flue.symptoms where slug=t.slug)) then raise exception 'invalid_symptoms'; end if;
  if exists (
    select from jsonb_each(ratings) r where not (r.key = any(tags))
      or r.value not in ('1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb,'5'::jsonb)
  ) then raise exception 'invalid_symptoms'; end if;
  insert into flue.reviews(id,user_id,condition_slug,cause_slug,basis,year,season,duration,days,overall,pain,disruption,recovery,repeat,
    symptom_answered,age_band,body,anonymous)
  values(p_id,u,p_slug,v.cause_slug,v.basis,v.year,v.season,v.duration,v.days,v.overall,v.pain,v.disruption,v.recovery,v.repeat,
    v.symptom_answered,v.age_band,v.body,v.anonymous)
  on conflict(id) do update set cause_slug=excluded.cause_slug,basis=excluded.basis,year=excluded.year,season=excluded.season,
    duration=excluded.duration,days=excluded.days,overall=excluded.overall,pain=excluded.pain,disruption=excluded.disruption,
    recovery=excluded.recovery,repeat=excluded.repeat,symptom_answered=excluded.symptom_answered,age_band=excluded.age_band,
    body=excluded.body,anonymous=excluded.anonymous,updated_at=now()
  where flue.reviews.user_id=u and flue.reviews.condition_slug=p_slug and flue.reviews.state='published';
  if not found then raise exception 'review_unavailable'; end if;
  -- Older clients omit the map entirely. Keep scores on retained selections
  -- for those clients, while an explicit empty object clears all scores.
  delete from flue.review_symptoms where review_id=p_id and not (symptom_slug = any(tags));
  insert into flue.review_symptoms(review_id,symptom_slug,severity)
    select p_id,tag,(ratings->>tag)::numeric::smallint from unnest(tags) tag
    on conflict (review_id,symptom_slug) do update set severity=excluded.severity
    where p_values ? 'symptom_severities';
  if old_review.id is null then
    perform flue.points(u,'review:'||p_slug,'review',(select amount from flue.point_rates where event='review'),p_id);
  end if;
  return p_id;
end $$;

create or replace function public.own_review(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(r)-'user_id' || jsonb_build_object(
    'symptoms',coalesce((select jsonb_agg(symptom_slug order by symptom_slug)
      from flue.review_symptoms where review_id=r.id),'[]'::jsonb),
    'symptom_severities',coalesce((select jsonb_object_agg(symptom_slug,severity)
      from flue.review_symptoms where review_id=r.id and severity is not null),'{}'::jsonb))
    from flue.reviews r where r.id=p_id and r.user_id=(select auth.uid()) and r.state='published'
$$;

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
    select t.review_id,jsonb_agg(s.name order by s.name) as names,
      jsonb_agg(jsonb_build_object('name',s.name,'severity',t.severity) order by s.name) as symptom_details
      from flue.review_symptoms t
      join flue.symptoms s on s.slug=t.symptom_slug join filtered f on f.id=t.review_id group by t.review_id
  ), page as (
    select f.*,t.names,t.symptom_details,likes.helpful,likes.reacted from filtered f left join tagged t on t.review_id=f.id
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
    select s.name,count(*) as count,count(t.severity) as severity_count,round(avg(t.severity),1) as average
      from filtered f join flue.review_symptoms t on t.review_id=f.id
      join flue.symptoms s on s.slug=t.symptom_slug where f.symptom_answered group by s.name
  ), basis_counts as (select basis, count(*) as n from filtered group by basis),
  season_counts as (select season as name,count(*) as count from filtered where season is not null group by season)
  select jsonb_build_object(
    'reviews',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'slug',condition_slug,'condition_name',condition_name,'created_at',created_at,'body',body,
      'author',case when anonymous then '익명' else nickname end,'cosmetic',case when not anonymous then cosmetic end,
      'basis',basis,'cause',cause_name,'cause_slug',case when cause_name is not null then cause_slug end,
      'year',year,'season',season,'duration',duration,'days',days,'symptoms',coalesce(names,'[]'::jsonb),'symptom_answered',symptom_answered,
      'symptom_details',coalesce(symptom_details,'[]'::jsonb),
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
