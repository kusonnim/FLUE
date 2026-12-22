import { cache } from 'react';
import { categories, causes, conditions, initialNotices, normalize, symptoms } from '@/lib/catalog';
import { first, kinds, metrics, type Cause, type Condition, type Metric, type Notice, type Query, type Review, type Statistics } from '@/lib/model';
import { db } from '@/lib/supabase';
import { publicCatalog } from '@/lib/public-catalog';

export async function directory(slugs: string[]): Promise<Condition[]> {
  const client = await db();
  if (!client) {
    const catalog = publicCatalog();
    return catalog ? [...new Set(slugs)].flatMap(slug => catalog.pages.get(slug) ?? [])
      : conditions.filter((entry) => slugs.includes(entry.slug));
  }
  const items: Condition[] = [];
  const selected = [...new Set(slugs)];
  for (let start = 0; start < selected.length; start += 50) {
    const { data, error } = await client.from('condition_directory').select('*').in('slug', selected.slice(start, start + 50));
    if (error) throw new Error('Catalog unavailable');
    items.push(...data as Condition[]);
  }
  return items;
}

export const condition = cache(async (slug: string) =>
  /^[a-z0-9-]+$/.test(slug) ? (await directory([slug]))[0] : undefined);

export const causeDirectory = cache(async () => {
  const client = await db();
  if (!client) return causes;
  const { data, error } = await client.from('cause_directory').select('*').order('name');
  if (error) throw new Error('Cause directory unavailable');
  return data as Cause[];
});

export const symptomDirectory = cache(async () => {
  const client = await db();
  if (!client) return symptoms;
  const { data, error } = await client.from('symptom_directory').select('*').order('name');
  if (error) throw new Error('Symptom directory unavailable');
  return data as typeof symptoms;
});

export async function search(query: Query) {
  const allCauses = await causeDirectory();
  const q = first(query.q).trim().slice(0, 100);
  const requestedCategory = first(query.category);
  const category = requestedCategory === 'kcd' || categories.some(({ slug }) => slug === requestedCategory) ? requestedCategory : '';
  const kind = Object.hasOwn(kinds, first(query.kind)) ? first(query.kind) : '';
  const cause = allCauses.some(({ slug }) => slug === first(query.cause)) ? first(query.cause) : '';
  const min = [1, 5, 10].includes(Number(first(query.min))) ? Number(first(query.min)) : 0;
  const sort = ['count', 'latest', ...metrics.map(({ key }) => key)].includes(first(query.sort)) ? first(query.sort) : '';
  const page = Math.max(1, Math.min(10000, Number.parseInt(first(query.page), 10) || 1));
  const pageSize = 10;
  const client = await db();
  const filters = { q, category, kind, cause, sort, min: min || undefined };
  if (client) {
    const { data, error } = await client.rpc('search_conditions', { p_query: q, p_category: category, p_kind: kind, p_cause: cause, p_min: min, p_sort: sort, p_offset: (page - 1) * pageSize });
    if (error) throw new Error('Search unavailable');
    return { ...data as { items: Condition[]; total: number }, page, pageSize, filters, causes: allCauses };
  }
  const term = normalize(q);
  const catalog = publicCatalog();
  const directory = catalog ? Array.from(catalog.pages.values()) : conditions;
  const matched = directory.map((item) => {
    const names = [item.name, ...item.aliases, item.code ?? '', ...item.causes.flatMap((link) => {
      const match = allCauses.find(({ slug }) => slug === link.slug);
      return [link.name, ...(match?.aliases ?? [])];
    })].map(normalize);
    const linked = catalog?.linked.get(item.slug) ?? [];
    const relevance = !term ? 0 : names.includes(term) ? 3 : linked.includes(term) ? 2
      : names.some(name => name.includes(term)) || linked.some(name => name.includes(term)) ? 1 : 0;
    return { item, relevance };
  }).filter(({ item, relevance }) => (!term || relevance > 0) && (!category || item.category === category) && (!kind || item.kind === kind) && (!cause || item.causes.some(({ slug }) => slug === cause)) && !min)
    .sort((a, b) => sort ? a.item.slug.localeCompare(b.item.slug) : b.relevance - a.relevance || a.item.slug.localeCompare(b.item.slug));
  return { items: matched.slice((page - 1) * pageSize, page * pageSize).map(({ item }) => item), total: matched.length, page, pageSize, filters, causes: allCauses };
}

export function ranking(items: Condition[], metric: Metric) {
  return items.filter((item) => item.review_count >= 5 && item.averages[metric] !== null)
    .sort((a, b) => ((a.averages[metric] ?? 0) - (b.averages[metric] ?? 0)) * (metric === 'overall' ? 1 : -1) || b.review_count - a.review_count || a.slug.localeCompare(b.slug)).slice(0, 5);
}

const emptyStatistics = (): Statistics => ({
  included: 0, total: 0,
  metrics: Object.fromEntries(metrics.map(({ key }) => [key, { average: null, count: 0, bins: [0, 0, 0, 0, 0] }])) as Statistics['metrics'],
  duration: { count: 0, average: null }, symptoms: { count: 0, tags: [] }, seasons: [],
});

export async function reviewFeed(filters: { slug?: string; basis?: string; year?: number; season?: string; cause?: string; sort?: string; page?: number } = {}) {
  const client = await db();
  if (!client) return { reviews: [] as Review[], stats: emptyStatistics() };
  const { data, error } = await client.rpc('review_feed', {
    p_slug: filters.slug ?? '', p_basis: filters.basis ?? '', p_year: filters.year ?? null, p_season: filters.season ?? '',
    p_cause: filters.cause ?? '', p_sort: filters.sort ?? '', p_offset: ((filters.page ?? 1) - 1) * 12,
    p_limit: filters.slug ? 12 : 3,
  });
  if (error) throw new Error('Review feed unavailable');
  return data as { reviews: Review[]; stats: Statistics };
}

export async function notices() {
  const client = await db();
  if (!client) return initialNotices;
  const { data, error } = await client.from('notice_board').select('*').order('published_at', { ascending: false });
  if (error) throw new Error('Notices unavailable');
  return data as Notice[];
}

export const shopDefaults = [
  { slug: 'nickname-change', name: '닉네임 변경권', description: '공개 닉네임을 한 번 바꿀 수 있어요.', price: 30, kind: 'consumable' },
  { slug: 'profile-title', name: '기록하는 사람', description: '닉네임 옆에 표시할 수 있는 프로필 칭호예요.', price: 50, kind: 'cosmetic' },
  { slug: 'quiet-badge', name: '기록 배지', description: '공개 질병평의 닉네임 옆에 작은 배지를 표시해요.', price: 100, kind: 'cosmetic' },
  { slug: 'sage-accent', name: '세이지 테마', description: '공개 질병평에 세이지색 테두리를 적용해요.', price: 100, kind: 'cosmetic' },
];

export async function shop() {
  const client = await db();
  if (!client) return shopDefaults;
  const { data, error } = await client.from('shop_catalog').select('*').order('price').order('slug');
  if (error) throw new Error('Shop unavailable');
  return data as typeof shopDefaults;
}
