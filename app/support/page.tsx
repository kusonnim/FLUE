import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { NoticeList, PageIntro, SectionTitle } from '@/components/ui';
import { urlWith } from '@/lib/model';
import { notices } from '@/lib/queries';
import { currentUser } from '@/lib/supabase';

const faq = [
  ['질병평을 어떻게 읽을 수 있나요?', '질병 검색에서 항목을 선택하세요. 건강정보와 경험 통계, 공개된 질병평 전체를 로그인 없이 읽을 수 있어요.'],
  ['질병평을 삭제하면 포인트는 어떻게 되나요?', '내 계정에서 작성한 글을 삭제할 수 있어요. 글 기여로 받은 포인트가 있다면 해당 적립을 회수하며 잔액이 부족해도 삭제할 수 있어요.'],
  ['확인 방식과 경험 점수는 어떤 의미인가요?', '확인 방식은 작성자가 직접 선택해요. 경험 점수는 통증이나 일상 지장 같은 개인 경험을 보여줘요.'],
  ['신고 처리나 운영 조치에 이의를 제기할 수 있나요?', '질병평의 신고 메뉴에 사유를 남겨주세요. 내 계정에서 신고 상태와 운영 조치 사유를 확인하고, 본인에 대한 조치에 이의를 제기할 수 있어요.'],
];
export const metadata = { title: '헬프센터' };
export default async function Support() {
  const [user, announcements] = await Promise.all([currentUser(), notices()]);
  const contact = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  return <div className="wrap narrow page stack"><PageIntro title="헬프센터" description="FLUE 이용과 계정, 질병평 운영에 관한 도움을 받을 수 있어요." />
    <section id="notices" className="panel"><SectionTitle title="공지사항" /><NoticeList items={announcements} /></section>
    <section className="panel accordion"><SectionTitle title="자주 묻는 질문" />{faq.map(([question, answer]) => <details key={question}><summary><strong>{question}</strong></summary><p className="muted">{answer}</p></details>)}</section>
    <section id="contact" className="panel padded info-block"><h2>서비스 문의</h2><p className="muted">문의는 서비스 운영팀이 받습니다. 연락처나 진료 문서를 문의 본문에 넣지 마세요.</p>
      {contact ? <p>회원과 비회원의 개인정보·권리 문의 <a className="text-link" href={`mailto:${contact}`}>{contact}</a></p> : <p className="muted">개인정보·권리 문의용 공개 이메일은 운영 환경에서 안내됩니다.</p>}
      {user ? <ActionForm task="inquiry"><label className="field">제목<input name="title" minLength={3} maxLength={100} required /></label><label className="field">문의 내용<textarea name="body" minLength={10} maxLength={2000} rows={5} required /></label><button className="button primary">비공개로 문의 제출</button></ActionForm> : <Link className="text-link" href={urlWith('/login', { next: '/support#contact' })}>로그인 후 서비스 문의</Link>}
      {user && <Link className="text-link" href="/account#inquiries">내 문의와 답변 보기</Link>}
    </section>
  </div>;
}
