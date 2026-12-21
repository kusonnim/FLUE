import Link from 'next/link';
import { PageIntro } from '@/components/ui';
export default function NotFound() { return <div className="wrap narrow page"><PageIntro title="페이지를 찾을 수 없어요" description="주소를 확인하거나 질병 검색에서 다시 찾아보세요." /><Link href="/search" className="button primary">질병 검색</Link></div>; }
