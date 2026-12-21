import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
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
  return (
    <div className="wrap narrow page">
      <Link className="text-link back-link" href={`/diseases/${item.slug}`}><ChevronLeft size={14} /> {item.name} 상세로 돌아가기</Link>
      <h1>질병평 작성</h1>
      <ReviewForm id={randomUUID()} item={item} symptoms={symptoms} />
    </div>
  );
}
