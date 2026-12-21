import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PageIntro } from '@/components/ui';
import { ReviewForm } from '@/components/review-form';
import { urlWith } from '@/lib/model';
import { directory, symptomDirectory } from '@/lib/queries';
import { currentUser } from '@/lib/supabase';

export const metadata = { title: '질병평 작성' };
export default async function NewReview({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [catalog, symptoms, user] = await Promise.all([directory(), symptomDirectory(), currentUser()]);
  const item = catalog.find((entry) => entry.slug === slug);
  if (!item) notFound();
  if (!user) redirect(urlWith('/login', { next: `/diseases/${slug}/review/new` }));
  return <div className="wrap narrow page"><Link className="text-link" href={`/diseases/${slug}`}>{item.name} 상세로 돌아가기</Link><PageIntro title="질병평 작성" description={`경험한 항목 · ${item.name}`} /><div className="panel padded"><ReviewForm id={randomUUID()} item={item} symptoms={symptoms} /></div></div>;
}
