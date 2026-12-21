import { notFound, redirect } from 'next/navigation';
import { PageIntro } from '@/components/ui';
import { ReviewForm, type EditableReview } from '@/components/review-form';
import { urlWith } from '@/lib/model';
import { directory, symptomDirectory } from '@/lib/queries';
import { currentUser, db } from '@/lib/supabase';

export const metadata = { title: '질병평 수정' };
export default async function EditReview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) notFound();
  const [client, user] = await Promise.all([db(), currentUser()]);
  if (!client || !user) redirect(urlWith('/login', { next: `/reviews/${id}/edit` }));
  const [{ data }, catalog, symptoms] = await Promise.all([client.rpc('own_review', { p_id: id }), directory(), symptomDirectory()]);
  const review = data as EditableReview | null;
  const item = catalog.find((entry) => entry.slug === review?.condition_slug);
  if (!review || !item) notFound();
  return <div className="wrap narrow page"><PageIntro title="질병평 수정" description={item.name} /><div className="panel padded"><ReviewForm id={id} item={item} symptoms={symptoms} review={review} /></div></div>;
}
