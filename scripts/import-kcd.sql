begin;
set local client_encoding = 'UTF8';
set local statement_timeout = '5min';
set local lock_timeout = '10s';
create temp table source_rows (id int generated always as identity, doc jsonb) on commit drop;
copy source_rows(doc) from stdin with (format csv);
-- SOURCE ROWS
create temp table units on commit drop as
  select x.* from source_rows s cross join lateral jsonb_to_recordset(s.doc)
    as x(slug text,name text,category text,code text) where s.id=3;
create temp table mappings on commit drop as
  select x.* from source_rows s cross join lateral jsonb_to_recordset(s.doc)
    as x(key text,slug text,direct boolean) where s.id=4;
create temp table result (report jsonb) on commit drop;
do $import$
declare
  meta jsonb := (select doc from source_rows where id=1);
  v text := meta#>>'{release,version}';
  rev text := meta#>>'{release,revision}';
  rid text := v || '/' || rev;
  previous jsonb;
  before_count integer;
  added integer := 0;
begin
  lock table flue.kcd_releases in share row exclusive mode;
  select metadata into previous from flue.kcd_releases where id=rid;
  if previous is not null and (previous<>meta or not exists(select from flue.kcd_releases where id=rid and active)) then
    raise exception 'Changed or retired revision. Use a new reviewed revision ID.';
  end if;
  if previous is null then
    insert into flue.kcd_releases(id,version,revision,effective,metadata)
      values(rid,v,rev,(meta#>>'{release,effective}')::date,meta);
    insert into flue.kcd_nodes(release,key,parent,position,level,code,ko,en,marker,source,aliases,reason)
      select rid,x.* from source_rows s cross join lateral jsonb_to_recordset(s.doc)
        as x(key text,parent text,position integer,level text,code text,ko text,en text,marker text,source text,aliases text[],reason text)
      where s.id=2;
  end if;
  lock table flue.conditions in share row exclusive mode;
  select count(*) into before_count from flue.conditions;
  if previous is null then
    if exists(select from units group by flue.normalized(name) having count(*)>1)
       or exists(select from units u join flue.conditions c on
          c.slug=u.slug or (c.code_system='KCD' and flue.normalized(c.code)=flue.normalized(u.code))
          or flue.normalized(u.name)=any(flue.kcd_terms(array[c.name]||c.aliases))
          where not (u.slug=c.slug and c.code_system is not distinct from 'KCD' and c.code is not distinct from u.code)) then
      raise exception 'Conflicting community identity. Review crosswalk before importing.';
    end if;
    insert into flue.categories(slug,name) values('kcd','기타 분류') on conflict do nothing;
    insert into flue.conditions(slug,name,category,kind,code,code_system,code_version,source_url,checked_on,published)
      select slug,name,category,'disease',code,'KCD',v,meta#>>'{release,sources,kcd.xlsx,url}',
             (meta#>>'{release,checked}')::date,true from units
      on conflict(slug) do nothing;
    get diagnostics added = row_count;
    insert into flue.kcd_links(release,key,slug,direct) select rid,key,slug,direct from mappings;
    update flue.kcd_releases set active=false where active;
    update flue.kcd_releases set active=true where id=rid;
  end if;
  if (select count(*) from flue.kcd_nodes where release=rid)<>(meta#>>'{report,records}')::int
     or (select count(*) from flue.kcd_links where release=rid)<>(meta#>>'{report,mapped}')::int
     or exists(select from flue.kcd_nodes n left join flue.kcd_links l using(release,key)
        where n.release=rid and (n.reason is null)<>(l.slug is not null)) then
    raise exception 'Catalog reconciliation failed';
  end if;
  insert into result select jsonb_build_object('preserved',before_count,'added',added,
    'reviewable',count(*) filter(where published),'total',count(*)) from flue.conditions;
end
$import$;
analyze flue.kcd_nodes;
analyze flue.kcd_links;
analyze flue.conditions;
select report from result;
