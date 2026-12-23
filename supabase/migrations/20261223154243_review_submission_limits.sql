-- save_review serializes writes on the author's profile via flue.member().
-- Keep a bounded rolling window per account, including edits and deleted posts.
-- No review text, email addresses or client identifiers are retained here.
create table flue.review_write_windows (
  user_id uuid primary key references flue.profiles(id) on delete cascade,
  recent timestamptz[] not null check (cardinality(recent) between 1 and 3)
);
alter table flue.review_write_windows enable row level security;
revoke all on flue.review_write_windows from public, anon, authenticated;

create function flue.limit_review_writes() returns trigger
language plpgsql set search_path = '' as $$
declare
  submitted timestamptz := clock_timestamp();
  times timestamptz[];
begin
  -- Deletion and moderation, including restoration, must always remain available.
  if new.state <> 'published' or (tg_op = 'UPDATE' and old.state <> 'published') then
    return null;
  end if;

  select array(select stamp from unnest(w.recent) stamp
               where stamp > submitted - interval '60 seconds')
    into times from flue.review_write_windows w where w.user_id = new.user_id for update;
  if cardinality(times) >= 3 then raise exception 'review_rate_limit'; end if;

  if exists (
    select from flue.reviews r
    where r.user_id = new.user_id and r.condition_slug = new.condition_slug
      and r.id <> new.id and r.state in ('published', 'hidden')
      and lower(regexp_replace(normalize(r.body, NFKC), '[[:space:]]+', '', 'g'))
        = lower(regexp_replace(normalize(new.body, NFKC), '[[:space:]]+', '', 'g'))
  ) then raise exception 'duplicate_review'; end if;

  insert into flue.review_write_windows(user_id,recent)
    values(new.user_id, array_append(times,submitted))
    on conflict (user_id) do update set recent = excluded.recent;
  return null;
end $$;
revoke all on function flue.limit_review_writes() from public, anon, authenticated;

-- AFTER only runs for actual writes. ON CONFLICT updates count once and an
-- idempotent retry of a create never reaches this trigger.
create trigger review_write_limit after insert or update of body on flue.reviews
  for each row execute function flue.limit_review_writes();

-- Preserve edits made by site operators to the initial notice.
update flue.notices set body = '질병 정보, 경험 통계, 공개 질병평은 로그인 없이 읽을 수 있습니다. 작성, 공감, 신고에는 로그인이 필요합니다.'
where slug = 'reading'
  and body = '질병 정보, 경험 통계, 공개 질병평은 로그인 없이 읽을 수 있습니다. 작성, 공감, 신고에는 이메일 인증 계정이 필요합니다.';
