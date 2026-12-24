-- Review-only responses. Existing symptom associations and historical
-- NULL severities stay untouched. An asymptomatic response has no intensity.
insert into flue.symptoms (slug, name) values ('other','기타'),('asymptomatic','무증상');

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
  -- Validate even idempotent create retries. Only the selected IDs and
  -- explicit ratings determine the answer, never a caller's confirmation flag.
  if jsonb_typeof(p_values->'symptoms') is distinct from 'array'
    or jsonb_typeof(ratings) is distinct from 'object' then
    raise exception 'invalid_symptoms';
  end if;
  if jsonb_array_length(p_values->'symptoms') not between 1 and 11 or exists (
    select from jsonb_array_elements(p_values->'symptoms') x where jsonb_typeof(x) <> 'string'
  ) then raise exception 'invalid_symptoms'; end if;
  tags := array(select jsonb_array_elements_text(p_values->'symptoms'));
  -- The primary key makes the number of matching rows smaller than the array
  -- length for both unknown IDs and repeated IDs.
  if cardinality(tags) <> (select count(*) from flue.symptoms where slug = any(tags)) then
    raise exception 'invalid_symptoms';
  end if;
  if p_values ? 'asymptomatic' and p_values->'asymptomatic' is distinct from to_jsonb('asymptomatic' = any(tags)) then
    raise exception 'invalid_symptoms';
  end if;
  if 'asymptomatic' = any(tags) then
    if cardinality(tags) <> 1 or ratings <> '{}'::jsonb then raise exception 'invalid_symptoms'; end if;
  elsif not (ratings ?& tags) or exists (
    select from jsonb_each(ratings) r where not (r.key = any(tags))
      or r.value not in ('1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb,'5'::jsonb)
  ) then raise exception 'invalid_symptoms'; end if;
  if old_review.id is not null and not p_edit then return p_id; end if;
  if old_review.id is null and p_edit then raise exception 'review_unavailable'; end if;
  if p_values->>'attest' is distinct from 'true' then raise exception 'attestation_required'; end if;
  if old_review.id is null and (select count(*) from flue.reviews where user_id=u and created_at>now()-interval '1 day')>=5 then
    raise exception 'daily_limit';
  end if;
  v := jsonb_populate_record(null::flue.reviews,p_values - 'symptom_answered');
  if v.year>extract(year from current_date) then raise exception 'invalid_year'; end if;
  if v.cause_slug is not null and not exists(select 1 from flue.causes where slug=v.cause_slug and published) then raise exception 'invalid_cause'; end if;
  v.body := btrim(v.body);
  if exists(select 1 from flue.reviews where user_id=u and condition_slug=p_slug and state='published' and id<>p_id and body=v.body) then
    raise exception 'duplicate_review';
  end if;
  insert into flue.reviews(id,user_id,condition_slug,cause_slug,basis,year,season,duration,days,overall,pain,disruption,recovery,repeat,
    symptom_answered,age_band,body,anonymous)
  values(p_id,u,p_slug,v.cause_slug,v.basis,v.year,v.season,v.duration,v.days,v.overall,v.pain,v.disruption,v.recovery,v.repeat,
    true,v.age_band,v.body,v.anonymous)
  on conflict(id) do update set cause_slug=excluded.cause_slug,basis=excluded.basis,year=excluded.year,season=excluded.season,
    duration=excluded.duration,days=excluded.days,overall=excluded.overall,pain=excluded.pain,disruption=excluded.disruption,
    recovery=excluded.recovery,repeat=excluded.repeat,symptom_answered=excluded.symptom_answered,age_band=excluded.age_band,
    body=excluded.body,anonymous=excluded.anonymous,updated_at=now()
  where flue.reviews.user_id=u and flue.reviews.condition_slug=p_slug and flue.reviews.state='published';
  if not found then raise exception 'review_unavailable'; end if;
  delete from flue.review_symptoms where review_id=p_id and not (symptom_slug = any(tags));
  insert into flue.review_symptoms(review_id,symptom_slug,severity)
    select p_id,tag,(ratings->>tag)::numeric::smallint from unnest(tags) tag
    on conflict (review_id,symptom_slug) do update set severity=excluded.severity;
  if old_review.id is null then
    perform flue.points(u,'review:'||p_slug,'review',(select amount from flue.point_rates where event='review'),p_id);
  end if;
  return p_id;
end $$;
