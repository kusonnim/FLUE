import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { conditions, normalize } from '@/lib/catalog';
import release from '@/data/kcd/release.json';
import type { Condition } from '@/lib/model';
import type { Classification } from '@/lib/kcd';

type Node = Omit<Classification, 'children' | 'unit'> & { parent: string | null; aliases: string[] };
type Snapshot = {
  version: string;
  source: { sha256: string; url: string };
  nodes: Node[];
  units: Pick<Condition, 'slug' | 'code' | 'category' | 'name' | 'kind'>[];
  links: { key: string; slug: string; direct: boolean }[];
};

// Server-only fallback for a public deployment that has no Supabase project.
// The snapshot contains reference data only. Never serialize the entire index.
function loadSnapshot() {
  const file = readFileSync(join(process.cwd(), 'data/kcd/hira-public.json.gz'));
  const data: Snapshot = JSON.parse(gunzipSync(file).toString('utf8'));
  if (data.source.sha256 !== release.sources['hira.csv'].sha256 || data.version !== release.version) {
    throw new Error('Public HIRA catalog version mismatch');
  }
  const pages = new Map(conditions.map(item => [item.slug, item]));
  for (const unit of data.units) {
    pages.set(unit.slug, {
      ...unit, aliases: [], causes: [], overview: null, source_url: data.source.url, checked_on: release.checked,
      code_system: 'KCD', code_version: data.version, review_count: 0, latest: null,
      averages: { overall: null, pain: null, disruption: null, recovery: null, repeat: null },
    });
  }

  const nodes = new Map<string, Classification>();
  const parents = new Map<string, string>();
  const children = new Map<string, Classification[]>();
  const terms = new Map<string, string[]>();
  const direct = new Map<string, Classification[]>();
  const linked = new Map<string, string[]>();
  for (const { parent, aliases, ...node } of data.nodes) {
    const entry = { ...node, children: false, unit: null };
    nodes.set(node.key, entry);
    if (parent) {
      parents.set(node.key, parent);
      nodes.get(parent)!.children = true;
    }
    const group = parent ?? '';
    if (!children.has(group)) children.set(group, []);
    children.get(group)!.push(entry);
    terms.set(node.key, [node.code, node.ko, node.en ?? '', ...aliases].map(normalize));
  }
  for (const { key, slug, direct: primary } of data.links) {
    const entry = nodes.get(key)!;
    const page = pages.get(slug)!;
    entry.unit = { slug, name: page.name };
    if (primary) {
      terms.get(key)!.push(...[page.name, ...page.aliases].map(normalize));
      if (!direct.has(slug)) direct.set(slug, []);
      direct.get(slug)!.push(entry);
    }
    if (!linked.has(slug)) linked.set(slug, []);
    linked.get(slug)!.push(...terms.get(key)!);
  }
  function browse(node: string, query: string, page: number) {
    const q = normalize(query);
    const trail: Classification[] = [];
    for (let key = node; nodes.has(key); key = parents.get(key) ?? '') trail.unshift(nodes.get(key)!);
    const items = q ? Array.from(terms, ([key, names]) => {
      const rank = names[0] === q ? 4 : names.includes(q) ? 3 : names[0].startsWith(q) ? 2
        : names.some(t => t.includes(q)) ? 1 : 0;
      return { key, rank };
    }).filter(row => row.rank).sort((a, b) => b.rank - a.rank).map(row => nodes.get(row.key)!)
      : children.get(node) ?? [];
    return { version: data.version, trail, total: items.length, items: items.slice((page - 1) * 25, page * 25) };
  }
  function branches(slug: string) {
    return (direct.get(slug) ?? []).map(item => ({
      version: data.version, item, parent: nodes.get(parents.get(item.key)!)!,
      children: children.get(item.key)?.slice(0, 5) ?? [],
    }));
  }
  return { pages, linked, browse, branches };
}

let snapshot: ReturnType<typeof loadSnapshot> | undefined;
export function publicCatalog() {
  if (process.env.FLUE_CATALOG_EDITION !== 'hira-public') return null;
  return snapshot ??= loadSnapshot();
}
