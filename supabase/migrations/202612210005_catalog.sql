-- Generated from data/catalog.json by npm run seed:catalog. Public reference links only.
insert into flue.categories values('respiratory','호흡기');
insert into flue.categories values('digestive','소화기');
insert into flue.categories values('skin','피부');
insert into flue.categories values('pain','통증·신경');
insert into flue.categories values('injury','근골격계');
insert into flue.categories values('eyes','눈');
insert into flue.causes(slug,name,kind,aliases,source_url,checked_on,published) values('influenza-virus','인플루엔자 바이러스','바이러스',array['Influenza virus']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5232','2026-12-21',true);
insert into flue.causes(slug,name,kind,aliases,source_url,checked_on,published) values('sars-cov-2','SARS-CoV-2','바이러스',array['코로나19 바이러스']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6677','2026-12-21',true);
insert into flue.causes(slug,name,kind,aliases,source_url,checked_on,published) values('norovirus','노로바이러스','바이러스',array['Norovirus']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6756','2026-12-21',true);
insert into flue.causes(slug,name,kind,aliases,source_url,checked_on,published) values('physical-injury','외상','물리적 손상',array['Physical injury']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5441','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('influenza','인플루엔자','respiratory','disease',array['독감','Influenza','Flu']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5232','2026-12-21',true);
insert into flue.condition_causes values('influenza','influenza-virus','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5232');
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('common-cold','감기','respiratory','condition',array['Common cold']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5423','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('viral-gastroenteritis','급성 바이러스 위장관염','digestive','disease',array['바이러스성 장염','Viral gastroenteritis']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6756','2026-12-21',true);
insert into flue.condition_causes values('viral-gastroenteritis','norovirus','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6756');
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('headache','두통','pain','symptom',array['Headache']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5830','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('urticaria','두드러기','skin','condition',array['Urticaria','Hives']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6581','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('sprain','염좌','injury','injury',array['발목 염좌','Sprain']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5441','2026-12-21',true);
insert into flue.condition_causes values('sprain','physical-injury','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5441');
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('covid-19','코로나19','respiratory','disease',array['코로나바이러스감염증-19','COVID-19']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6677','2026-12-21',true);
insert into flue.condition_causes values('covid-19','sars-cov-2','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6677');
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('cough','기침(성인)','respiratory','symptom',array['기침','Cough']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6253','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('asthma','천식','respiratory','disease',array['Asthma']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6784','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('constipation','변비','digestive','symptom',array['Constipation']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5827','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('gerd','위식도역류질환','digestive','disease',array['GERD','Gastroesophageal reflux disease']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=2057','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('irritable-bowel-syndrome','과민성장증후군','digestive','condition',array['IBS','과민성 대장 증후군']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5250','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('atopic-dermatitis','아토피피부염','skin','disease',array['아토피','Atopic dermatitis']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6582','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('eczema','습진','skin','condition',array['Eczema']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5694','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('acne','여드름','skin','condition',array['Acne']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6969','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('migraine','편두통','pain','disease',array['Migraine']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6557','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('low-back-pain','요통','injury','symptom',array['허리 통증','Low back pain']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=3796','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('dry-eye','안구건조증','eyes','condition',array['Dry eye']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6983','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('allergic-conjunctivitis','알레르기결막염','eyes','disease',array['Allergic conjunctivitis']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5266','2026-12-21',true);
insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values('epidemic-keratoconjunctivitis','유행각결막염','eyes','disease',array['Epidemic keratoconjunctivitis']::text[],'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5270','2026-12-21',true);
insert into flue.symptoms values('cough','기침');
insert into flue.condition_symptoms values('cough','cough','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6253');
insert into flue.condition_symptoms values('common-cold','cough','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5423');
insert into flue.condition_symptoms values('influenza','cough','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5232');
insert into flue.condition_symptoms values('covid-19','cough','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6677');
insert into flue.condition_symptoms values('asthma','cough','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6784');
insert into flue.symptoms values('fever','발열');
insert into flue.condition_symptoms values('influenza','fever','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5232');
insert into flue.condition_symptoms values('covid-19','fever','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6677');
insert into flue.condition_symptoms values('viral-gastroenteritis','fever','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6756');
insert into flue.symptoms values('runny-nose','콧물');
insert into flue.condition_symptoms values('common-cold','runny-nose','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5423');
insert into flue.condition_symptoms values('influenza','runny-nose','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5232');
insert into flue.symptoms values('headache','두통');
insert into flue.condition_symptoms values('headache','headache','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5830');
insert into flue.condition_symptoms values('migraine','headache','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6557');
insert into flue.condition_symptoms values('influenza','headache','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5232');
insert into flue.symptoms values('diarrhea','설사');
insert into flue.condition_symptoms values('viral-gastroenteritis','diarrhea','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6756');
insert into flue.condition_symptoms values('irritable-bowel-syndrome','diarrhea','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5250');
insert into flue.symptoms values('nausea','메스꺼움');
insert into flue.condition_symptoms values('viral-gastroenteritis','nausea','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6756');
insert into flue.condition_symptoms values('migraine','nausea','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6557');
insert into flue.symptoms values('itching','가려움');
insert into flue.condition_symptoms values('urticaria','itching','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6581');
insert into flue.condition_symptoms values('atopic-dermatitis','itching','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6582');
insert into flue.condition_symptoms values('eczema','itching','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5694');
insert into flue.condition_symptoms values('allergic-conjunctivitis','itching','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5266');
insert into flue.symptoms values('eye-discomfort','눈 불편감');
insert into flue.condition_symptoms values('dry-eye','eye-discomfort','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6983');
insert into flue.condition_symptoms values('allergic-conjunctivitis','eye-discomfort','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5266');
insert into flue.condition_symptoms values('epidemic-keratoconjunctivitis','eye-discomfort','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5270');
insert into flue.symptoms values('back-pain','허리 통증');
insert into flue.condition_symptoms values('low-back-pain','back-pain','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=3796');
insert into flue.symptoms values('joint-pain','관절 통증');
insert into flue.condition_symptoms values('sprain','joint-pain','https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5441');
insert into flue.shop_items(slug,name,description,price,kind) values
  ('nickname-change','닉네임 변경권','공개 닉네임을 한 번 바꿀 수 있어요.',30,'consumable'),
  ('profile-title','기록하는 사람','닉네임 옆에 표시할 수 있는 프로필 칭호예요.',50,'cosmetic'),
  ('quiet-badge','기록 배지','공개 질병평의 닉네임 옆에 작은 배지를 표시해요.',100,'cosmetic'),
  ('sage-accent','세이지 테마','공개 질병평에 세이지색 테두리를 적용해요.',100,'cosmetic');
insert into flue.notices(slug,title,body,published_at) values
  ('reading','질병 정보와 질병평은 누구나 볼 수 있어요','질병 정보, 경험 통계, 공개 질병평은 로그인 없이 읽을 수 있습니다. 작성, 공감, 신고에는 이메일 인증 계정이 필요합니다.','2026-12-21'),
  ('sources','증상으로 찾기에서 공공 건강정보를 확인하세요','증상으로 찾기는 질병관리청의 건강정보를 찾아보는 공개 색인입니다. 답변이나 의료기록을 수집하지 않습니다.','2026-12-21'),
  ('review-privacy','질병평을 작성할 때 개인정보를 가려주세요','경험을 공유하기 전에 이름, 연락처, 진료 문서, 다른 사람을 식별할 수 있는 내용을 지워 주세요. 공개 글에 익명 표시를 선택할 수 있습니다.','2026-12-21');
