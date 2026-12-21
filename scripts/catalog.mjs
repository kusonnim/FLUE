import { readFileSync, writeFileSync } from 'node:fs';

const seed = JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url), 'utf8'));
const q = (value) => `'${String(value).replaceAll("'", "''")}'`;
const list = (values) => `array[${values.map(q).join(',')}]::text[]`;
const url = (source) => q(`https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=${source}`);
const output = ['-- Generated from data/catalog.json by npm run seed:catalog. Public reference links only.'];

for (const category of seed.categories) output.push(`insert into flue.categories values(${q(category.slug)},${q(category.name)});`);
for (const cause of seed.causes) {
  output.push(`insert into flue.causes(slug,name,kind,aliases,source_url,checked_on,published) values(${q(cause.slug)},${q(cause.name)},${q(cause.kind)},${list(cause.aliases)},${url(cause.source)},${q(seed.sourceCheckedOn)},true);`);
}
for (const item of seed.conditions) {
  output.push(`insert into flue.conditions(slug,name,category,kind,aliases,source_url,checked_on,published) values(${q(item.slug)},${q(item.name)},${q(item.category)},${q(item.kind)},${list(item.aliases)},${url(item.source)},${q(seed.sourceCheckedOn)},true);`);
  for (const cause of item.causes) output.push(`insert into flue.condition_causes values(${q(item.slug)},${q(cause)},${url(item.source)});`);
}
for (const symptom of seed.symptoms) {
  output.push(`insert into flue.symptoms values(${q(symptom.slug)},${q(symptom.name)});`);
  for (const slug of symptom.conditions) {
    const item = seed.conditions.find((condition) => condition.slug === slug);
    if (!item) throw new Error(`Unknown condition: ${slug}`);
    output.push(`insert into flue.condition_symptoms values(${q(slug)},${q(symptom.slug)},${url(item.source)});`);
  }
}

output.push(`insert into flue.shop_items(slug,name,description,price,kind) values
  ('nickname-change','닉네임 변경권','공개 닉네임을 한 번 바꿀 수 있어요.',30,'consumable'),
  ('profile-title','기록하는 사람','닉네임 옆에 표시할 수 있는 프로필 칭호예요.',50,'cosmetic'),
  ('quiet-badge','기록 배지','공개 질병평의 닉네임 옆에 작은 배지를 표시해요.',100,'cosmetic'),
  ('sage-accent','세이지 테마','공개 질병평에 세이지색 테두리를 적용해요.',100,'cosmetic');`);
output.push(`insert into flue.notices(slug,title,body,published_at) values
  ('reading','질병 정보와 질병평은 누구나 볼 수 있어요','질병 정보, 경험 통계, 공개 질병평은 로그인 없이 읽을 수 있습니다. 작성, 공감, 신고에는 이메일 인증 계정이 필요합니다.','2026-12-21'),
  ('sources','증상으로 찾기에서 공공 건강정보를 확인하세요','증상으로 찾기는 질병관리청의 건강정보를 찾아보는 공개 색인입니다. 답변이나 의료기록을 수집하지 않습니다.','2026-12-21'),
  ('review-privacy','질병평을 작성할 때 개인정보를 가려주세요','경험을 공유하기 전에 이름, 연락처, 진료 문서, 다른 사람을 식별할 수 있는 내용을 지워 주세요. 공개 글에 익명 표시를 선택할 수 있습니다.','2026-12-21');`);

writeFileSync(new URL('../supabase/migrations/202612210005_catalog.sql', import.meta.url), `${output.join('\n')}\n`);
