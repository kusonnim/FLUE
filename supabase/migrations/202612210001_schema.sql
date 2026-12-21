create schema flue;
revoke all on schema flue from public, anon, authenticated;

create table flue.categories (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'), name text not null
);
create table flue.causes (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'), name text not null, kind text not null,
  aliases text[] not null default '{}', source_url text check (source_url like 'https://%'), checked_on date,
  published boolean not null default false
);
create table flue.conditions (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'), name text not null,
  category text not null references flue.categories,
  kind text not null check (kind in ('disease','condition','symptom','injury')),
  aliases text[] not null default '{}', code text, code_system text, code_version text,
  source_url text check (source_url like 'https://%'), checked_on date, published boolean not null default false,
  check (num_nonnulls(code,code_system,code_version) in (0,3)), unique(code_system,code_version,code)
);
create table flue.condition_causes (
  condition_slug text references flue.conditions, cause_slug text references flue.causes,
  source_url text not null check (source_url like 'https://%'), primary key(condition_slug,cause_slug)
);
create table flue.symptoms (slug text primary key, name text unique not null);
create table flue.condition_symptoms (
  condition_slug text references flue.conditions, symptom_slug text references flue.symptoms,
  source_url text not null check (source_url like 'https://%'), primary key(condition_slug,symptom_slug)
);
create table flue.staff (
  user_id uuid references auth.users on delete cascade,
  role text check (role in ('moderator','editor','admin','clinical_reviewer')),
  primary key(user_id,role)
);
create table flue.health_versions (
  id uuid primary key default gen_random_uuid(), condition_slug text not null references flue.conditions,
  version integer not null check(version > 0), overview text not null, source_url text not null check(source_url like 'https://%'),
  author uuid, reviewer uuid,
  checked_on date, state text not null default 'draft' check(state in ('draft','reviewed','published','retired')),
  check (state not in ('reviewed','published') or (reviewer is not null and author is distinct from reviewer and checked_on is not null)),
  unique(condition_slug,version)
);
create unique index one_health_publication on flue.health_versions(condition_slug) where state = 'published';
create table flue.rule_versions (
  id uuid primary key default gen_random_uuid(), version integer unique not null check(version > 0), scope jsonb not null,
  rules jsonb not null, safety_cases jsonb not null, sources text[] not null check(cardinality(sources) > 0),
  author uuid, reviewer uuid,
  approved_by uuid, checked_on date,
  state text not null default 'draft' check(state in ('draft','reviewed','approved','published','retired')),
  check(state = 'draft' or (reviewer is not null and reviewer is distinct from author and checked_on is not null)),
  check(state not in ('approved','published') or (approved_by is not null and approved_by is distinct from author))
);
create unique index one_rule_publication on flue.rule_versions(state) where state = 'published';

create table flue.shop_items (
  slug text primary key check(slug ~ '^[a-z0-9-]+$'), name text not null, description text not null,
  price integer not null check(price > 0), kind text not null check(kind in ('consumable','cosmetic')),
  active boolean not null default true
);
create table flue.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null check(char_length(nickname) between 2 and 24 and nickname ~ '^[[:alnum:]가-힣 _-]+$'),
  nickname_changed boolean not null default false, cosmetic text references flue.shop_items
);
create unique index profiles_nickname on flue.profiles(lower(normalize(nickname, NFKC)));
create table flue.sanctions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references flue.profiles on delete cascade,
  expires_at timestamptz not null, reason text not null, created_at timestamptz not null default now()
);
create index active_sanctions_user on flue.sanctions (user_id,expires_at);
create table flue.reviews (
  id uuid primary key, user_id uuid not null references flue.profiles on delete cascade,
  condition_slug text not null references flue.conditions, cause_slug text,
  basis text not null default 'unknown' check(basis in ('clinician','lab','self_test','guess','unknown')),
  year smallint check(year between 1900 and 2200), season text check(season in ('spring','summer','fall','winter')),
  duration text not null check(duration in ('days','ongoing','unknown','na')),
  days smallint check(days between 1 and 3650),
  overall smallint not null check(overall between 1 and 5), pain smallint not null check(pain between 1 and 5),
  disruption smallint not null check(disruption between 1 and 5), recovery smallint check(recovery between 1 and 5),
  repeat smallint not null check(repeat between 1 and 5),
  symptom_answered boolean not null default false, age_band text check(age_band in ('under-18','18-29','30-49','50-64','65-plus')),
  body text not null, anonymous boolean not null default true,
  state text not null default 'published' check(state in ('published','hidden','removed','deleted')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check(season is null or year is not null), check((duration = 'days') = (days is not null)),
  check((state = 'deleted' and body = '') or (state <> 'deleted' and char_length(body) between 20 and 3000)),
  foreign key (condition_slug,cause_slug) references flue.condition_causes(condition_slug,cause_slug)
);
create index published_reviews_by_condition on flue.reviews(condition_slug,created_at desc,id) where state='published';
create index reviews_by_owner on flue.reviews(user_id,created_at desc);
create table flue.review_symptoms (
  review_id uuid references flue.reviews on delete cascade, symptom_slug text references flue.symptoms,
  primary key(review_id,symptom_slug)
);
create table flue.reactions (
  review_id uuid references flue.reviews on delete cascade, user_id uuid references flue.profiles on delete cascade,
  primary key(review_id,user_id)
);
create table flue.reports (
  id uuid primary key default gen_random_uuid(), review_id uuid not null references flue.reviews on delete cascade,
  user_id uuid not null references flue.profiles on delete cascade,
  reason text not null check (reason in ('privacy','harmful','abuse','spam','fabricated','harassment','other')),
  detail text not null default '' check(char_length(detail) <= 1500),
  state text not null default 'open' check(state in ('open','resolved','dismissed')),
  decision text, created_at timestamptz not null default now()
);
create unique index one_open_report on flue.reports(review_id,user_id) where state='open';
create index reports_by_owner on flue.reports(user_id,created_at desc);
create table flue.moderation (
  id uuid primary key default gen_random_uuid(), review_id uuid not null references flue.reviews on delete cascade,
  staff_id uuid references auth.users on delete set null,
  action text not null check(action in ('hide','remove','restore','dismiss','warn','restrict')),
  reason text not null check(char_length(reason) between 5 and 1500), created_at timestamptz not null default now()
);
alter table flue.sanctions add column moderation_id uuid unique references flue.moderation on delete set null;
create table flue.appeals (
  id uuid primary key default gen_random_uuid(), moderation_id uuid not null unique references flue.moderation on delete cascade,
  user_id uuid not null references flue.profiles on delete cascade, body text not null check(char_length(body) between 10 and 1500),
  state text not null default 'open' check(state in ('open','accepted','rejected')), decision text,
  created_at timestamptz not null default now()
);
create table flue.proposals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references flue.profiles on delete cascade,
  topic text not null check(topic in ('condition','cause','correction')), name text not null check(char_length(name) between 2 and 80),
  aliases text[] not null default '{}', category text references flue.categories, cause_slug text references flue.causes,
  kind text not null, target_slug text references flue.conditions,
  source_url text not null check(source_url like 'https://%' and char_length(source_url) <= 500),
  detail text not null default '' check(char_length(detail) <= 1500), state text not null default 'open' check(state in ('open','approved','rejected')),
  decision text, result_slug text, created_at timestamptz not null default now(),
  check((topic='correction') = (target_slug is not null))
);
create table flue.ledger (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references flue.profiles on delete cascade,
  event_key text not null, amount integer not null,
  event text not null check(event in ('registration','review','reversal','restore','proposal','purchase','adjustment')),
  original_id uuid references flue.ledger, review_id uuid references flue.reviews on delete cascade,
  created_at timestamptz not null default now(), unique(user_id,event_key),
  check(amount <> 0 or event in ('registration','review','proposal'))
);
create table flue.point_rates (
  event text primary key check(event in ('registration','review','proposal')), amount integer not null check(amount between 0 and 10000)
);
insert into flue.point_rates values ('registration',30),('review',30),('proposal',20);
create table flue.purchases (
  id uuid primary key, user_id uuid not null references flue.profiles on delete cascade,
  item_slug text not null references flue.shop_items, price integer not null check(price > 0),
  created_at timestamptz not null default now()
);
create table flue.entitlements (
  user_id uuid references flue.profiles on delete cascade, item_slug text references flue.shop_items,
  quantity integer not null check(quantity >= 0), primary key(user_id,item_slug)
);
create table flue.notices (
  slug text primary key check(slug ~ '^[a-z0-9-]+$'), title text not null, body text not null,
  published_at timestamptz, created_at timestamptz not null default now()
);
create table flue.inquiries (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references flue.profiles on delete cascade,
  title text not null check(char_length(title) between 3 and 100), body text not null check(char_length(body) between 10 and 2000),
  state text not null default 'open' check(state in ('open','answered')), created_at timestamptz not null default now()
);
create table flue.inquiry_replies (
  id uuid primary key default gen_random_uuid(), inquiry_id uuid not null references flue.inquiries on delete cascade,
  staff_id uuid references auth.users on delete set null, body text not null check(char_length(body) between 5 and 2000),
  created_at timestamptz not null default now()
);
create table flue.audit (
  id uuid primary key default gen_random_uuid(), staff_id uuid references auth.users on delete set null,
  action text not null, target text not null, reason text not null, created_at timestamptz not null default now()
);

do $$ declare t regclass; begin
  for t in select c.oid::regclass from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'flue' and c.relkind = 'r' loop
    execute format('alter table %s enable row level security', t);
  end loop;
end $$;
revoke all on all tables in schema flue from public, anon, authenticated;
