import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/ui';
import { dateLabel } from '@/lib/model';
import { notices } from '@/lib/queries';

export default async function NoticePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const notice = (await notices()).find((entry) => entry.slug === slug);
  if (!notice) notFound();
  return <div className="wrap narrow page stack"><Link className="text-link" href="/support#notices">공지사항 목록</Link><article className="panel padded"><PageIntro title={notice.title} description={dateLabel(notice.published_at)} /><p className="body-text">{notice.body}</p></article></div>;
}
