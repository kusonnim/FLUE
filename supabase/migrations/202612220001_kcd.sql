-- Versioned reference data. A classification never grants permission to post a review.
create table flue.kcd_releases (
  id text primary key, version text not null, revision text not null, effective date not null,
  metadata jsonb not null, active boolean not null default false,
  imported_at timestamptz not null default now(), unique (version,revision)
);
create unique index kcd_current on flue.kcd_releases(active) where active;

create function flue.kcd_terms(names text[]) returns text[] language sql immutable set search_path='' as $$
  select array(select flue.normalized(n) from unnest(names) n)
$$;
-- GIN candidates include single Hangul characters and two-character Korean words.
-- A subsequent literal match rejects grams occurring in different terms or orders.
create function flue.kcd_grams(terms text[]) returns text[] language sql immutable set search_path='' as $$
  select array(select distinct g from unnest(terms) term
    cross join lateral generate_series(1,char_length(term)) i
    cross join lateral (values(substr(term,i,1)),(substr(term,i,2))) as s(g))
$$;
create table flue.kcd_nodes (
  release text references flue.kcd_releases, key text, parent text, position integer not null,
  level text not null check(level in ('chapter','group','block','category','subcategory','detail','subdetail','morphology','activity')),
  code text not null, ko text not null, en text, marker text not null, source text not null,
  aliases text[] not null, reason text,
  terms text[] generated always as (flue.kcd_terms(array[code,ko,en] || aliases)) stored,
  primary key(release,key), unique(release,level,code),
  foreign key(release,parent) references flue.kcd_nodes(release,key),
  check ((parent is null) = (level in ('chapter','morphology')) and parent is distinct from key)
);
create index kcd_children on flue.kcd_nodes(release,parent,position);
create index kcd_lookup on flue.kcd_nodes using gin (flue.kcd_grams(terms));
create table flue.kcd_links (
  release text, key text, slug text not null references flue.conditions, direct boolean not null,
  primary key(release,key), foreign key(release,key) references flue.kcd_nodes(release,key)
);
create index kcd_by_slug on flue.kcd_links(slug,release);
alter table flue.kcd_releases enable row level security;
alter table flue.kcd_nodes enable row level security;
alter table flue.kcd_links enable row level security;
revoke all on flue.kcd_releases,flue.kcd_nodes,flue.kcd_links from public,anon,authenticated;

create function flue.kcd_matches(p_release text,q text) returns table(key text, relevance int)
language sql stable set search_path='' set plan_cache_mode='force_custom_plan' as $$
  select n.key, case
    when n.terms[1]=q and level not in ('block','group','chapter') then 6
    when q=any(n.terms[1:3]) then 5
    when q=any(n.terms) then 4
    when n.terms[1] like q||'%' then 3 else 1 end
  from flue.kcd_nodes n
  where n.release=p_release and q<>'' and flue.kcd_grams(n.terms) @> flue.kcd_grams(array[q])
    and case when q ~ '^[a-z]$' then n.terms[1] like q||'%' else array_to_string(n.terms,'|') like '%'||q||'%' end
$$;

-- Public projections intentionally omit raw aliases, private release manifests and hidden entries.
create function flue.kcd_item(n flue.kcd_nodes) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('key',n.key,'code',n.code,'ko',n.ko,'en',n.en,'level',n.level,'marker',n.marker,
    'unit',(select jsonb_build_object('slug',c.slug,'name',c.name) from flue.kcd_links l
       join flue.conditions c on c.slug=l.slug and c.published where l.release=n.release and l.key=n.key),
    'children',exists(select 1 from flue.kcd_nodes ch where ch.release=n.release and ch.parent=n.key))
$$;

create function public.browse_kcd(p_node text,p_query text,p_offset integer) returns jsonb
language sql stable security definer set search_path='' as $$
  with recursive args as (
    select id,version,flue.normalized(left(p_query,100)) q from flue.kcd_releases where active
  ), trail as (
    select n.*,0 as depth from flue.kcd_nodes n join args a on n.release=a.id where n.key=p_node
    union all
    select n.*,t.depth+1 from trail t join flue.kcd_nodes n on n.release=t.release and n.key=t.parent where depth<12
  ), matches as materialized (
    select m.key,m.relevance from args a cross join lateral flue.kcd_matches(a.id,a.q) m where a.q<>''
    union all
    select l.key,4 from args a join flue.kcd_links l on l.release=a.id and l.direct
      join flue.conditions c on c.slug=l.slug and c.published
      where a.q<>'' and a.q=any(flue.kcd_terms(array[c.name]||c.aliases))
  ), hits as materialized (
    select n.key,n.position,0 as relevance from args a join flue.kcd_nodes n on n.release=a.id
      where a.q='' and ((p_node='' and n.level='chapter') or (p_node='morphology' and n.level='morphology')
        or n.parent=nullif(p_node,''))
    union all
    select m.key,n.position,max(m.relevance) from args a cross join matches m
      join flue.kcd_nodes n on n.release=a.id and n.key=m.key group by m.key,n.position
  ), page as (
    select * from hits order by relevance desc,position limit 25 offset greatest(p_offset,0)
  )
  select jsonb_build_object('version',a.version,'total',(select count(*) from hits),
    'trail',coalesce((select jsonb_agg(flue.kcd_item(n) order by t.depth desc)
      from trail t join flue.kcd_nodes n on n.release=t.release and n.key=t.key),'[]'),
    'items',coalesce((select jsonb_agg(flue.kcd_item(n) order by p.relevance desc,p.position)
      from page p join flue.kcd_nodes n on n.release=a.id and n.key=p.key),'[]'))
  from args a
$$;

create function public.condition_kcd(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('item',flue.kcd_item(n),'version',r.version,
    'parent',flue.kcd_item(p),'children',coalesce((
      select jsonb_agg(flue.kcd_item(ch) order by ch.position) from
        (select * from flue.kcd_nodes where release=r.id and parent=n.key order by position limit 5) ch
    ),'[]')) order by n.position),'[]')
  from flue.kcd_releases r join flue.kcd_links l on l.release=r.id and l.direct
    join flue.conditions c on c.slug=l.slug and c.published
    join flue.kcd_nodes n on n.release=l.release and n.key=l.key
    join flue.kcd_nodes p on p.release=n.release and p.key=n.parent
  where r.active and l.slug=p_slug
$$;

-- Preserve the existing API and sorting semantics. Rank only published community units.
create index condition_lookup on flue.conditions using gin
  (flue.kcd_grams(flue.kcd_terms(array[name,code] || aliases))) where published;
create or replace function public.search_conditions(p_query text,p_category text,p_kind text,p_cause text,p_min integer,p_sort text,p_offset integer)
returns jsonb language sql stable security definer set search_path='' as $$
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
$$;

revoke all on function public.browse_kcd(text,text,integer),public.condition_kcd(text) from public;
grant execute on function public.browse_kcd(text,text,integer),public.condition_kcd(text) to anon,authenticated;
notify pgrst,'reload schema';
