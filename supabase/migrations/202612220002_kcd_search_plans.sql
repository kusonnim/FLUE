-- A generic SQL plan misestimates broad result sets once the full KCD
-- catalog is available. Replan per search to fold unused filters and joins.
create or replace function public.search_conditions(p_query text,p_category text,p_kind text,p_cause text,p_min integer,p_sort text,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' set plan_cache_mode='force_custom_plan' as $$
begin
  return (
    with term as (select flue.normalized(left(p_query,100)) as q),
    candidates as (
      select c.slug,0 as rank from flue.conditions c,term where c.published and q=''
      union all
      select c.slug,case when q=flue.normalized(c.name) or q=flue.normalized(c.code) then 6
        when q=any(t.names) then 5 else 1 end
      from flue.conditions c cross join term cross join lateral
        (select flue.kcd_terms(array[c.name,c.code] || c.aliases) names) t
      where c.published and q<>'' and flue.kcd_grams(t.names) @> flue.kcd_grams(array[q])
        and exists(select 1 from unnest(t.names) a where strpos(a,q)>0)
      union all
      select l.condition_slug,1 from flue.condition_causes l join flue.causes a on l.cause_slug=a.slug
        cross join term where q<>'' and a.published and exists(
          select 1 from unnest(array[a.name]||a.aliases) n where strpos(flue.normalized(n),q)>0)
      union all
      select l.slug,case when n.terms[1]=q then 6 when q=any(n.terms) then 5 else 1 end
      from term cross join flue.kcd_releases r join flue.kcd_links l on l.release=r.id
        join flue.kcd_nodes n on n.release=l.release and n.key=l.key
        where r.active and q<>'' and flue.kcd_grams(n.terms) @> flue.kcd_grams(array[q])
          and array_to_string(n.terms,'|') like '%'||q||'%'
    ), matched as materialized (
      select d.*,c.rank from (select slug,max(rank) as rank from candidates group by slug) c
        join public.condition_directory d using(slug)
      where (p_category='' or d.category=p_category) and (p_kind='' or d.kind=p_kind)
        and (p_cause='' or d.causes @> jsonb_build_array(jsonb_build_object('slug',p_cause))) and d.review_count>=greatest(0,p_min)
    ), ranked as (
      select matched.*,row_number() over(order by
        case when p_sort='' then rank end desc nulls last,
        case when p_sort='count' then review_count end desc nulls last,
        case when p_sort='latest' then latest end desc nulls last,
        case when p_sort='overall' then (averages->>'overall')::numeric end asc nulls last,
        case when p_sort in ('pain','disruption','recovery','repeat') then (averages->>p_sort)::numeric end desc nulls last,
        review_count desc,slug) as row_number from matched
    )
    select jsonb_build_object('total',(select count(*) from matched),
      'items',coalesce((select jsonb_agg(to_jsonb(ranked)-'rank'-'row_number' order by row_number) from ranked
        where row_number > greatest(0,p_offset) and row_number <= greatest(0,p_offset)::bigint+10),'[]'::jsonb))
  );
end
$$;
