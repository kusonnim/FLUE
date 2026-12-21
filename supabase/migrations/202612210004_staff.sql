create function flue.require_role(variadic roles text[]) returns uuid language plpgsql set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists(select 1 from flue.staff s join auth.users a on a.id=s.user_id
    where s.user_id=u and s.role=any(roles) and a.email_confirmed_at is not null) then
    raise exception 'staff_required' using errcode='42501';
  end if;
  return u;
end $$;

create function public.staff_queue() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := flue.require_role('admin','moderator','editor','clinical_reviewer');
  can_moderate boolean := exists(select 1 from flue.staff where user_id=u and role in ('moderator','admin'));
  can_edit boolean := exists(select 1 from flue.staff where user_id=u and role in ('editor','admin'));
begin
  return jsonb_build_object('moderate',can_moderate,'edit',can_edit,
    'reports',case when can_moderate then coalesce((select jsonb_agg(to_jsonb(x)) from (
      select q.id,q.review_id,q.reason,q.detail,q.created_at,r.body as review_body,r.state as review_state,r.condition_slug
      from flue.reports q join flue.reviews r on r.id=q.review_id where q.state='open'
      order by (q.reason in ('privacy','harmful')) desc,q.created_at limit 100) x),'[]'::jsonb) else '[]'::jsonb end,
    'appeals',case when can_moderate then coalesce((select jsonb_agg(to_jsonb(x)) from (
      select a.id,a.body,a.created_at,m.review_id,m.reason,r.state as review_state from flue.appeals a
      join flue.moderation m on m.id=a.moderation_id join flue.reviews r on r.id=m.review_id where a.state='open'
      order by a.created_at limit 100) x),'[]'::jsonb) else '[]'::jsonb end,
    'inquiries',case when can_moderate then coalesce((select jsonb_agg(to_jsonb(x)-'user_id') from (
      select * from flue.inquiries where state='open' order by created_at limit 100) x),'[]'::jsonb) else '[]'::jsonb end,
    'proposals',case when can_edit then coalesce((select jsonb_agg(to_jsonb(x)-'user_id') from (
      select * from flue.proposals where state='open' order by created_at limit 100) x),'[]'::jsonb) else '[]'::jsonb end,
    'health',case when can_edit or exists(select 1 from flue.staff where user_id=u and role='clinical_reviewer') then coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,condition_slug,version,overview,source_url,state,checked_on from flue.health_versions order by condition_slug,version desc limit 100) x),'[]'::jsonb) else '[]'::jsonb end,
    'audit',coalesce((select jsonb_agg(to_jsonb(x)-'staff_id') from (
      select * from flue.audit where staff_id=u or exists(select 1 from flue.staff where user_id=u and role='admin')
      order by created_at desc limit 50) x),'[]'::jsonb));
end $$;

create function flue.moderate(u uuid,p_id uuid,p_action text,p_reason text,p_days integer default null) returns void
language plpgsql set search_path = '' as $$
declare r flue.reviews; next_state text; decision_id uuid;
begin
  select * into r from flue.reviews where id=p_id;
  if not found or r.user_id=u then raise exception 'review_unavailable'; end if;
  perform 1 from flue.profiles where id=r.user_id for update;
  select * into r from flue.reviews where id=p_id for update;
  if not found or r.state='deleted' then raise exception 'review_unavailable'; end if;
  next_state := case p_action when 'hide' then 'hidden' when 'remove' then 'removed' when 'restore' then 'published' else r.state end;
  if next_state<>r.state then
    update flue.reviews set state=next_state,updated_at=now() where id=p_id;
    perform flue.review_points(p_id,next_state='published');
  end if;
  insert into flue.moderation(review_id,staff_id,action,reason) values(p_id,u,p_action,p_reason) returning id into decision_id;
  if p_action='restrict' then
    if p_days is null or p_days not between 1 and 365 then raise exception 'invalid_days'; end if;
    insert into flue.sanctions(user_id,expires_at,reason,moderation_id) values(r.user_id,now()+make_interval(days=>p_days),p_reason,decision_id);
  end if;
end $$;

create function public.staff_action(p_task text,p_data jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid; target uuid := nullif(p_data->>'id','')::uuid; reason_text text := btrim(p_data->>'reason');
  action text := p_data->>'action'; published_slug text := trim(p_data->>'slug'); proposal flue.proposals;
  report flue.reports; appeal flue.appeals; result_target text; author_subject uuid;
begin
  if p_task in ('report','review','appeal','inquiry') then u := flue.require_role('admin','moderator');
  elsif p_task in ('proposal','notice','health_draft','catalog') then u := flue.require_role('admin','editor');
  elsif p_task='health_review' or p_task='rule_review' then u := flue.require_role('clinical_reviewer');
  else u := flue.require_role('admin'); end if;
  if reason_text is null or char_length(reason_text) not between 5 and 1500 then raise exception 'reason_required'; end if;
  case p_task
    when 'report' then
      select * into report from flue.reports where id=target and state='open' for update;
      if not found then raise exception 'request_unavailable'; end if;
      if action<>'dismiss' then perform flue.moderate(u,report.review_id,action,reason_text,nullif(p_data->>'days','')::integer); end if;
      update flue.reports set state=case when action='dismiss' then 'dismissed' else 'resolved' end,decision=reason_text where flue.reports.id=target;
    when 'review' then
      perform flue.moderate(u,target,action,reason_text,nullif(p_data->>'days','')::integer);
    when 'appeal' then
      select * into appeal from flue.appeals where id=target and state='open' for update;
      if not found or action not in ('accept','reject') then raise exception 'request_unavailable'; end if;
      if action='accept' then
        update flue.sanctions set expires_at=now() where moderation_id=appeal.moderation_id and expires_at>now();
        select m.review_id into result_target from flue.moderation m where m.id=appeal.moderation_id and m.action in ('hide','remove');
        if result_target is not null and not exists(select 1 from flue.moderation later join flue.moderation appealed on appealed.id=appeal.moderation_id where later.review_id=appealed.review_id and later.created_at>appealed.created_at and later.action in ('hide','remove','restore')) then
          perform flue.moderate(u,result_target::uuid,'restore',reason_text);
        end if;
      end if;
      update flue.appeals set state=case when action='accept' then 'accepted' else 'rejected' end,decision=reason_text where flue.appeals.id=target;
    when 'inquiry' then
      update flue.inquiries set state='answered' where id=target and state='open';
      if not found then raise exception 'request_unavailable'; end if;
      insert into flue.inquiry_replies(inquiry_id,staff_id,body) values(target,u,reason_text);
    when 'proposal' then
      select * into proposal from flue.proposals where id=target and state='open' for update;
      if not found or action not in ('approve','reject') or proposal.user_id=u then raise exception 'request_unavailable'; end if;
      if action='approve' then
        lock table flue.conditions,flue.causes in share row exclusive mode;
        if proposal.topic='cause' then
          if exists(select 1 from flue.causes a where flue.normalized(proposal.name)=any(array(select flue.normalized(n) from unnest(array[a.name]||a.aliases) n))) then raise exception 'duplicate_proposal'; end if;
          insert into flue.causes(slug,name,kind,aliases,source_url,checked_on,published) values(published_slug,proposal.name,proposal.kind,array_remove(proposal.aliases,''),proposal.source_url,current_date,true);
        elsif proposal.topic='condition' then
          if exists(select 1 from flue.conditions c where flue.normalized(proposal.name)=any(array(select flue.normalized(n) from unnest(array[c.name]||c.aliases) n))) then raise exception 'duplicate_proposal'; end if;
          insert into flue.conditions(slug,name,kind,category,aliases,source_url,checked_on,published)
            values(published_slug,proposal.name,proposal.kind,proposal.category,array_remove(proposal.aliases,''),proposal.source_url,current_date,true);
        else
          published_slug := proposal.target_slug;
          update flue.conditions c set aliases=array(select distinct n from unnest(c.aliases||array[proposal.name]||proposal.aliases) n where n<>'' order by n)
            where c.slug=proposal.target_slug and c.published;
          if not found then raise exception 'condition_unavailable'; end if;
        end if;
        if proposal.topic<>'cause' and proposal.cause_slug is not null then
          insert into flue.condition_causes values(published_slug,proposal.cause_slug,proposal.source_url) on conflict do nothing;
        end if;
        perform 1 from flue.profiles where id=proposal.user_id for update;
        perform flue.points(proposal.user_id,'proposal:'||target,'proposal',(select amount from flue.point_rates where event='proposal'));
      end if;
      update flue.proposals set state=case when action='approve' then 'approved' else 'rejected' end,result_slug=case when action='approve' then published_slug end,decision=reason_text where id=target;
    when 'notice' then
      if char_length(p_data->>'title') not between 3 and 100 or char_length(p_data->>'body') not between 10 and 5000 then raise exception 'invalid_notice'; end if;
      insert into flue.notices(slug,title,body,published_at) values(published_slug,p_data->>'title',p_data->>'body',case when action='publish' then now() end)
      on conflict on constraint notices_pkey do update set title=excluded.title,body=excluded.body,published_at=excluded.published_at;
    when 'catalog' then
      if action not in ('publish','unpublish') then raise exception 'invalid_action'; end if;
      update flue.conditions c set published=action='publish' where c.slug=published_slug and (action='unpublish' or c.source_url is not null);
      if not found then raise exception 'condition_unavailable'; end if;
    when 'adjustment' then
      select user_id into author_subject from flue.reviews where id=target and state<>'deleted';
      if not found or author_subject=u or (p_data->>'amount')::integer not between -10000 and 10000 then raise exception 'invalid_adjustment'; end if;
      perform 1 from flue.profiles where id=author_subject for update;
      perform flue.points(author_subject,'adjustment:'||(p_data->>'request_id')::uuid,'adjustment',(p_data->>'amount')::integer);
    when 'shop' then
      if action not in ('activate','deactivate') or (p_data->>'amount')::integer not between 1 and 10000 then raise exception 'invalid_item'; end if;
      update flue.shop_items i set active=action='activate',price=(p_data->>'amount')::integer where i.slug=published_slug;
      if not found then raise exception 'item_unavailable'; end if;
    when 'rates' then
      if (p_data->>'amount')::integer not between 0 and 10000 then raise exception 'invalid_adjustment'; end if;
      update flue.point_rates set amount=(p_data->>'amount')::integer where event=published_slug;
      if not found then raise exception 'invalid_action'; end if;
    when 'health_draft' then
      perform 1 from flue.conditions c where c.slug=published_slug for update;
      if not found then raise exception 'condition_unavailable'; end if;
      insert into flue.health_versions(condition_slug,version,overview,source_url,author)
        values(published_slug,coalesce((select max(version) from flue.health_versions where condition_slug=published_slug),0)+1,p_data->>'body',p_data->>'source',u);
    when 'health_review' then
      update flue.health_versions set state='reviewed',reviewer=u,checked_on=current_date where id=target and state='draft' and author is distinct from u;
      if not found then raise exception 'request_unavailable'; end if;
    when 'health_publish' then
      select condition_slug into result_target from flue.health_versions where id=target and state in ('reviewed','retired');
      if not found then raise exception 'request_unavailable'; end if;
      perform 1 from flue.conditions c where c.slug=result_target for update;
      update flue.health_versions set state='retired' where condition_slug=result_target and state='published';
      update flue.health_versions set state='published' where id=target;
    when 'rule_review' then
      update flue.rule_versions set state='reviewed',reviewer=u,checked_on=current_date where id=target and state='draft' and author is distinct from u;
      if not found then raise exception 'request_unavailable'; end if;
    when 'rule_approve' then
      update flue.rule_versions set state='approved',approved_by=u where id=target and state='reviewed' and author is distinct from u;
      if not found then raise exception 'request_unavailable'; end if;
    when 'rule_publish' then
      lock table flue.rule_versions in share row exclusive mode;
      if not exists(select 1 from flue.rule_versions where id=target and state in ('approved','retired')) then raise exception 'request_unavailable'; end if;
      update flue.rule_versions set state='retired' where state='published';
      update flue.rule_versions set state='published' where id=target;
    else raise exception 'invalid_action';
  end case;
  insert into flue.audit(staff_id,action,target,reason) values(u,concat_ws(':',p_task,action),coalesce(target::text,published_slug,''),reason_text);
end $$;

revoke all on all functions in schema flue from public,anon,authenticated;
revoke all on function public.staff_queue(),public.staff_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.staff_queue(),public.staff_action(text,jsonb) to authenticated;
