import { db } from '@/lib/supabase';
import { publicCatalog } from '@/lib/public-catalog';
import { first, type Query } from '@/lib/model';

export type Classification = {
  key: string; code: string; level: string; ko: string; en: string | null; marker: string;
  children: boolean; unit: { slug: string; name: string } | null;
};
type Branch = { version: string; item: Classification; parent: Classification; children: Classification[] };
type Results = { version: string; total: number; trail: Classification[]; items: Classification[] };

export async function browse(query: Query) {
  const client = await db();
  const q = first(query.q).trim().slice(0, 100);
  const node = q ? '' : first(query.node).slice(0, 40);
  const page = Math.max(1, Math.min(10000, parseInt(first(query.page), 10) || 1));
  if (!client) {
    const data = publicCatalog()?.browse(node, q, page);
    return data ? { ...data, q, node, page } : null;
  }
  const { data, error } = await client.rpc('browse_kcd', { p_query: q, p_node: node, p_offset: (page - 1) * 25 });
  if (error?.code === 'PGRST202') return null;
  if (error) throw new Error('Classification unavailable');
  return data ? { ...data as Results, q, node, page } : null;
}

export async function branches(slug: string): Promise<Branch[]> {
  const client = await db();
  if (!client) return publicCatalog()?.branches(slug) ?? [];
  const { data, error } = await client.rpc('condition_kcd', { p_slug: slug });
  if (error?.code === 'PGRST202') return [];
  if (error) throw new Error('Classification links unavailable');
  return data;
}
