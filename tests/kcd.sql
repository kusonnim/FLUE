-- Run with psql -v ON_ERROR_STOP=1 on an isolated Supabase instance after the pinned import.
begin;
set local statement_timeout = '5s';
do $$
declare
  hira_only boolean := coalesce((select metadata#>>'{release,edition}'='hira-public'
    from flue.kcd_releases where active),false);
  actual jsonb;
  term text;
  wanted text;
  first_page jsonb;
  second_page jsonb;
  candidate uuid := gen_random_uuid();
  new_review uuid := gen_random_uuid();
  expanded_review uuid := gen_random_uuid();
  fixture jsonb := '{"attest":true,"body":"가상 테스트 자료입니다. 분류와 질병평 연결 확인용입니다.","basis":"unknown","duration":"na","overall":2,"pain":3,"disruption":1,"repeat":4,"anonymous":true,"symptoms":["asymptomatic"]}';
begin
  assert (select count(*) from flue.kcd_nodes where release=(select id from flue.kcd_releases where active))
    = (case when hira_only then 45121 else 46108 end);
  assert (select count(*) from flue.kcd_links where release=(select id from flue.kcd_releases where active))=13385;
  assert (select count(*) from flue.conditions where published)=5742;
  assert not exists(select from flue.kcd_nodes n join flue.kcd_links l using(release,key)
    where n.release=(select id from flue.kcd_releases where active) and
      (n.marker='*' or n.code ~ '^(B9[5-8]|[V-Z]|U0[89]|U1[12]|U8[2-5]|U99|O8[0-4]|T3[12])'));
  assert not exists(select from flue.condition_causes where condition_slug like 'kcd-%');
  assert not exists(select from flue.condition_symptoms where condition_slug like 'kcd-%');
  assert not has_table_privilege('anon','flue.kcd_releases','select');
  assert not has_table_privilege('authenticated','flue.kcd_nodes','insert');
  for term,wanted in values
    ('충치','kcd-k02'), ('맹장염','kcd-k35'), ('급성 충수염','kcd-k35'), ('제1형 당뇨병','kcd-e10'),
    ('독 감','influenza'), ('J00','common-cold'), ('G43.1','migraine'),
    ('e119','kcd-e11'), ('Ｅ１１．９','kcd-e11'), ('제 2형 당뇨병','kcd-e11'),
    ('ChOlErA','kcd-a00'), ('위 암','kcd-c16'), ('고혈압','kcd-i10'),
    ('J30.0','kcd-j300'), ('J30.1','kcd-j301'), ('E11.51','kcd-e11'), ('S06.00','kcd-s060'),
    ('G47.30','kcd-g4730'), ('g4731','kcd-g4731'), ('폐쇄성수면무호흡','kcd-g4730'),
    ('J84.11','kcd-j8411'), ('Q44.2','kcd-q442'), ('K83.1','kcd-k831'), ('U04.9','kcd-u04')
  loop
    actual := public.search_conditions(term,'','','',0,'',0);
    assert actual#>>'{items,0,slug}'=wanted, term;
  end loop;
  assert public.browse_kcd('','E1151',0)#>>'{items,0,code}'='E11.51';
  assert public.browse_kcd('','감 기',0)#>>'{items,0,key}'='J00';
  assert public.browse_kcd('','유방암',0)#>>'{items,0,key}'='C50';
  if hira_only then
    assert public.browse_kcd('morphology','',0)->>'total'='0';
    assert not exists(select from flue.kcd_nodes where release=(select id from flue.kcd_releases where active)
                      and source not in ('hira.csv','FLUE'));
  else
    assert public.browse_kcd('','M8000/0',0)#>>'{items,0,level}'='morphology';
    assert public.browse_kcd('morphology','',0)->>'total'='957';
    assert public.browse_kcd('C50','',0)#>>'{trail,-2,key}'='block:C50';
    assert public.browse_kcd('U780','',0)#>>'{trail,-2,key}'='group:U78-U79';
  end if;
  assert public.browse_kcd('','V01.00',0)#>'{items,0,unit}'='null'::jsonb;
  assert public.browse_kcd('','Z00',0)#>'{items,0,unit}'='null'::jsonb;
  assert public.browse_kcd('','G47.3',0)#>'{items,0,unit}'='null'::jsonb;
  assert public.browse_kcd('G473','',0)#>>'{items,0,unit,slug}'='kcd-g4730';
  assert public.browse_kcd('E1151','',0)#>>'{trail,-2,key}'='E115';
  assert public.browse_kcd('','',0)->>'total'='22';
  first_page := public.search_conditions('','','','',0,'',0);
  second_page := public.search_conditions('','','','',0,'',10);
  assert jsonb_array_length(first_page->'items')=10 and first_page->>'total'=second_page->>'total';
  assert jsonb_array_length(public.search_conditions('','','','',0,'',5740)->'items')=2;
  assert public.search_conditions('S06.00','','injury','',0,'',0)#>>'{items,0,slug}'='kcd-s060';
  assert not exists(select from jsonb_array_elements(first_page->'items') p
    join jsonb_array_elements(second_page->'items') s on p->>'slug'=s->>'slug');

  insert into auth.users(id,email_confirmed_at) values(candidate,now());
  perform set_config('request.jwt.claim.sub',candidate::text,true);
  perform public.save_review(new_review,'kcd-e11',fixture,false);
  assert public.member_snapshot()->>'balance'='60';
  assert public.review_feed('kcd-e11','',null,'','','',0,12)#>>'{reviews,0,id}'=new_review::text;
  assert not exists(select from flue.reviews where id=new_review and condition_slug='kcd-e10');
  for term in values ('kcd-z00'), ('kcd-b95'), ('kcd-u099'), ('kcd-g473'), ('kcd-o80') loop
    begin
      perform public.save_review(gen_random_uuid(),term,fixture,false);
      assert false, term;
    exception when raise_exception then
      assert sqlerrm='condition_unavailable', sqlerrm;
    end;
  end loop;
  perform public.save_review(expanded_review,'kcd-g4730',fixture,false);
  assert public.review_feed('kcd-g4730','',null,'','','',0,12)#>>'{reviews,0,id}'=expanded_review::text;
  assert public.review_feed('kcd-g4731','',null,'','','',0,12)->'reviews'='[]'::jsonb;
  assert public.search_conditions('G473','','','',1,'count',0)->>'total'='1';
  update flue.conditions set published=false where slug='kcd-e11';
  assert public.condition_kcd('kcd-e11')='[]'::jsonb;
  assert public.browse_kcd('','E119',0)#>'{items,0,unit}'='null'::jsonb;
  assert public.search_conditions('E119','','','',0,'',0)->>'total'='0';
end $$;
rollback;
