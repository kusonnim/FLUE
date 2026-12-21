import { cache } from 'react';
import { redirect } from 'next/navigation';
import { currentUser, db } from '@/lib/supabase';
import { urlWith } from '@/lib/model';

type Timed = { id: string; created_at: string };
type Ticket = Timed & { state: string; decision: string | null };
export type MemberData = {
  balance: number; roles: string[]; restriction: string | null; entitlements: Record<string, number>;
  profile: { nickname: string; cosmetic: string | null; nickname_changed: boolean };
  reviews: (Timed & { state: string; condition_slug: string })[];
  reports: (Ticket & { reason: string })[];
  proposals: (Ticket & { name: string; result_slug: string | null })[];
  moderation: (Timed & { review_id: string; action: string; reason: string })[];
  appeals: (Ticket & { moderation_id: string })[];
  inquiries: (Ticket & { title: string; body: string; replies: { body: string; date: string }[] })[];
  ledger: { event_key: string; event: string; amount: number; created_at: string }[];
};

export async function requireMember(path: string) {
  const [client, user] = await Promise.all([db(), currentUser()]);
  if (!client || !user) redirect(urlWith('/login', { next: path }));
  return client;
}

export const memberData = cache(async () => {
  const client = await db();
  if (!client || !await currentUser()) return null;
  const { data, error } = await client.rpc('member_snapshot');
  if (error) throw new Error('Account data unavailable');
  return data as MemberData;
});
