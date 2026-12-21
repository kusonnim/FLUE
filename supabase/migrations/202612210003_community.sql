create function flue.points(p_user uuid,p_key text,p_event text,p_amount integer,p_review uuid default null,p_original uuid default null)
returns void language sql set search_path = '' as $$
  insert into flue.ledger(user_id,event_key,event,amount,review_id,original_id)
    select p_user,p_key,p_event,p_amount,p_review,p_original where p_amount<>0 or p_event in ('registration','review','proposal')
  on conflict(user_id,event_key) do nothing
$$;

create function flue.member(p_write boolean default true) returns uuid language plpgsql set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null) then
    raise exception 'membership_required' using errcode='42501';
  end if;
  insert into flue.profiles (id,nickname) values (u,'회원-' || left(replace(gen_random_uuid()::text,'-',''),16)) on conflict(id) do nothing;
  perform 1 from flue.profiles where id=u for update;
  if p_write and exists(select 1 from flue.sanctions where user_id=u and expires_at>now()) then
    raise exception 'account_restricted' using errcode='42501';
  end if;
  perform flue.points(u,'registration','registration',(select amount from flue.point_rates where event='registration'));
  return u;
end $$;

create function flue.balance(p_user uuid) returns bigint language sql stable set search_path = '' as $$
  select coalesce(sum(amount),0) from flue.ledger where user_id=p_user
$$;

create function flue.review_points(p_review uuid,p_restore boolean) returns void language plpgsql set search_path = '' as $$
declare original flue.ledger; restoration flue.ledger;
begin
  select * into original from flue.ledger where review_id=p_review and event='review';
  if not found then return; end if;
  select * into restoration from flue.ledger where review_id=p_review and event='restore';
  if p_restore then
    if exists(select 1 from flue.ledger where user_id=original.user_id and event_key='revoke:'||p_review) then
      perform flue.points(original.user_id,'restore:'||p_review,'restore',original.amount,p_review,original.id);
    end if;
  elsif restoration.id is not null then
    perform flue.points(original.user_id,'revoke-restore:'||p_review,'reversal',-restoration.amount,p_review,restoration.id);
  else
    perform flue.points(original.user_id,'revoke:'||p_review,'reversal',-original.amount,p_review,original.id);
  end if;
end $$;

create function public.save_review(p_id uuid,p_slug text,p_values jsonb,p_edit boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := flue.member(); old_review flue.reviews; v flue.reviews; tags text[];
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
  select array(select distinct jsonb_array_elements_text(coalesce(p_values->'symptoms','[]'))) into tags;
  if cardinality(tags)>10 or (cardinality(tags)>0 and v.symptom_answered is distinct from true) then raise exception 'invalid_symptoms'; end if;
  if exists(select 1 from unnest(tags) as t(slug) where not exists(select 1 from flue.symptoms where slug=t.slug)) then raise exception 'invalid_symptoms'; end if;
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
  delete from flue.review_symptoms where review_id=p_id;
  insert into flue.review_symptoms(review_id,symptom_slug) select p_id,unnest(tags);
  if old_review.id is null then
    perform flue.points(u,'review:'||p_slug,'review',(select amount from flue.point_rates where event='review'),p_id);
  end if;
  return p_id;
end $$;

create function public.delete_review(p_id uuid) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := flue.member(false); slug text;
begin
  update flue.reviews set state='deleted',body='',cause_slug=null,basis='unknown',age_band=null,year=null,season=null,
    duration='unknown',days=null,anonymous=true,symptom_answered=false,overall=1,pain=1,disruption=1,recovery=null,repeat=1,updated_at=now()
    where id=p_id and user_id=u returning condition_slug into slug;
  if not found then raise exception 'review_unavailable' using errcode='42501'; end if;
  delete from flue.review_symptoms where review_id=p_id;
  delete from flue.reactions where review_id=p_id;
  update flue.reports set state='resolved',decision='작성자가 질병평을 삭제했습니다.',detail='' where review_id=p_id and state='open';
  perform flue.review_points(p_id,false);
  return slug;
end $$;

create function public.own_review(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(r)-'user_id' || jsonb_build_object('symptoms',coalesce((select jsonb_agg(symptom_slug) from flue.review_symptoms where review_id=r.id),'[]'::jsonb))
    from flue.reviews r where r.id=p_id and r.user_id=(select auth.uid()) and r.state='published'
$$;

create function public.buy_item(p_id uuid,p_slug text) returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := flue.member(); item flue.shop_items; existing flue.purchases;
begin
  select * into existing from flue.purchases where id=p_id;
  if found then
    if existing.user_id=u and existing.item_slug=p_slug then return flue.balance(u); end if;
    raise exception 'invalid_purchase';
  end if;
  select * into item from flue.shop_items where slug=p_slug and active for share;
  if not found then raise exception 'item_unavailable'; end if;
  if item.kind='cosmetic' and exists(select 1 from flue.entitlements where user_id=u and item_slug=p_slug and quantity>0) then raise exception 'already_owned'; end if;
  if flue.balance(u)<item.price then raise exception 'insufficient_points'; end if;
  insert into flue.purchases(id,user_id,item_slug,price) values(p_id,u,p_slug,item.price);
  perform flue.points(u,'purchase:'||p_id,'purchase',-item.price);
  insert into flue.entitlements values(u,p_slug,1) on conflict(user_id,item_slug) do update set quantity=flue.entitlements.quantity+1;
  return flue.balance(u);
end $$;

create function public.community_action(p_task text,p_data jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := flue.member(p_task not in ('inquiry','appeal','profile')); r flue.reviews; nick text; good text;
  target uuid := nullif(p_data->>'id','')::uuid; topic text := p_data->>'topic';
begin
  if p_task in ('reaction','report') then
    select * into r from flue.reviews where id=target and state='published' for share;
    if not found or r.user_id=u or not exists(select 1 from flue.conditions where slug=r.condition_slug and published) then raise exception 'review_unavailable'; end if;
  end if;
  case p_task
    when 'reaction' then
      if (p_data->>'add')::boolean then insert into flue.reactions values(target,u) on conflict do nothing;
      else delete from flue.reactions where review_id=target and user_id=u; end if;
    when 'report' then
      if (select count(*) from flue.reports where user_id=u and created_at>now()-interval '1 day')>=10 then raise exception 'daily_limit'; end if;
      insert into flue.reports(review_id,user_id,reason,detail) values(target,u,p_data->>'reason',coalesce(p_data->>'detail',''))
        on conflict(review_id,user_id) where state='open' do nothing;
    when 'proposal' then
      if (select count(*) from flue.proposals where user_id=u and created_at>now()-interval '1 day')>=5 then raise exception 'daily_limit'; end if;
      if topic in ('condition','correction') and p_data->>'kind' not in ('disease','condition','symptom','injury') then raise exception 'invalid_proposal'; end if;
      if topic='cause' and p_data->>'kind' not in ('바이러스','세균','알레르기','물리적 손상','복합 요인','기타') then raise exception 'invalid_proposal'; end if;
      if exists(select 1 from flue.proposals where user_id=u and state='open' and flue.normalized(name)=flue.normalized(p_data->>'name')) then raise exception 'duplicate_proposal'; end if;
      insert into flue.proposals(user_id,topic,name,aliases,category,cause_slug,kind,target_slug,source_url,detail)
      values(u,topic,trim(p_data->>'name'),regexp_split_to_array(left(coalesce(p_data->>'aliases',''),250),'\s*,\s*'),
        nullif(p_data->>'category',''),nullif(p_data->>'cause',''),p_data->>'kind',nullif(p_data->>'target',''),p_data->>'source',coalesce(p_data->>'detail',''));
    when 'inquiry' then
      if (select count(*) from flue.inquiries where user_id=u and created_at>now()-interval '1 day')>=5 then raise exception 'daily_limit'; end if;
      insert into flue.inquiries(user_id,title,body) values(u,trim(p_data->>'title'),trim(p_data->>'body'));
    when 'appeal' then
      if not exists(select 1 from flue.moderation m join flue.reviews v on v.id=m.review_id where m.id=target and v.user_id=u and m.action in ('hide','remove','restrict','warn') and v.state<>'deleted') then raise exception 'appeal_unavailable'; end if;
      insert into flue.appeals(moderation_id,user_id,body) values(target,u,trim(p_data->>'body')) on conflict(moderation_id) do nothing;
    when 'profile' then
      nick := normalize(trim(p_data->>'nickname'), NFKC);
      good := nullif(p_data->>'cosmetic','');
      if good is not null and not exists(select 1 from flue.entitlements e join flue.shop_items i on i.slug=e.item_slug where e.user_id=u and e.item_slug=good and e.quantity>0 and i.kind='cosmetic') then raise exception 'item_unavailable'; end if;
      if (select nickname<>nick and nickname_changed from flue.profiles where id=u) then
        update flue.entitlements set quantity=quantity-1 where user_id=u and item_slug='nickname-change' and quantity>0;
        if not found then raise exception 'nickname_entitlement_required'; end if;
      end if;
      update flue.profiles set nickname=nick, cosmetic=good,nickname_changed=nickname_changed or nickname<>nick where id=u;
    else raise exception 'invalid_action';
  end case;
end $$;

create function public.member_snapshot() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := flue.member(false);
begin
  return jsonb_build_object(
    'profile',(select to_jsonb(p)-'id' from flue.profiles p where id=u),'balance',flue.balance(u),
    'roles',coalesce((select jsonb_agg(role) from flue.staff where user_id=u),'[]'::jsonb),
    'restriction',(select max(expires_at) from flue.sanctions where user_id=u and expires_at>now()),
    'reviews',coalesce((select jsonb_agg(to_jsonb(r) order by created_at desc) from (select id,condition_slug,state,created_at from flue.reviews where user_id=u and state<>'deleted' limit 100) r),'[]'::jsonb),
    'reports',coalesce((select jsonb_agg(to_jsonb(r)-'user_id' order by created_at desc) from flue.reports r where user_id=u),'[]'::jsonb),
    'proposals',coalesce((select jsonb_agg(to_jsonb(p)-'user_id' order by created_at desc) from flue.proposals p where user_id=u),'[]'::jsonb),
    'moderation',coalesce((select jsonb_agg(to_jsonb(m)-'staff_id' order by m.created_at desc) from flue.moderation m join flue.reviews r on r.id=m.review_id where r.user_id=u and r.state<>'deleted' and m.action in ('hide','remove','warn','restrict')),'[]'::jsonb),
    'appeals',coalesce((select jsonb_agg(to_jsonb(a)-'user_id' order by created_at desc) from flue.appeals a where user_id=u),'[]'::jsonb),
    'inquiries',coalesce((select jsonb_agg(to_jsonb(q)-'user_id' || jsonb_build_object('replies',coalesce((select jsonb_agg(jsonb_build_object('body',a.body,'date',a.created_at) order by a.created_at) from flue.inquiry_replies a where a.inquiry_id=q.id),'[]'::jsonb)) order by q.created_at desc) from flue.inquiries q where user_id=u),'[]'::jsonb),
    'ledger',coalesce((select jsonb_agg(to_jsonb(l) order by created_at desc) from (select amount,event,created_at,event_key from flue.ledger where user_id=u order by created_at desc limit 100) l),'[]'::jsonb),
    'entitlements',coalesce((select jsonb_object_agg(item_slug,quantity) from flue.entitlements where user_id=u),'{}'::jsonb)
  );
end $$;

create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := flue.member(false);
begin
  delete from auth.users where id=u;
end $$;

revoke all on all functions in schema flue from public,anon,authenticated;
revoke all on function public.save_review(uuid,text,jsonb,boolean),public.delete_review(uuid),public.own_review(uuid),public.buy_item(uuid,text),public.community_action(text,jsonb),public.member_snapshot(),public.delete_account() from public,anon,authenticated;
grant execute on function public.save_review(uuid,text,jsonb,boolean),public.delete_review(uuid),public.own_review(uuid),public.buy_item(uuid,text),public.community_action(text,jsonb),public.member_snapshot(),public.delete_account() to authenticated;
