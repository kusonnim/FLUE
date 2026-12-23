import Link from 'next/link';
import { PageIntro } from '@/components/ui';

export const metadata = { title: '이용 및 개인정보 안내' };
export default function Policies() {
  return <div className="wrap narrow page stack policy"><PageIntro title="이용 및 개인정보 안내" />
    <section className="panel padded" id="terms"><h2>이용약관</h2><p>누구나 건강정보와 공개 질병평을 무료로 읽을 수 있어요. 로그인한 회원은 글을 작성하거나 공감, 신고, 제안, 포인트샵 구매에 참여할 수 있어요. 포인트는 서비스의 선택적인 꾸미기 기능에 사용해요.</p></section>
    <section className="panel padded" id="privacy"><h2>개인정보 안내</h2><p>Supabase Auth에서 이메일과 비밀번호로 로그인을 처리해요. 가입 이메일만으로 본인 여부를 판단하거나 운영 권한을 부여하지 않아요. 공개 질병평에는 선택한 닉네임이나 ‘익명’만 표시돼요. 비공개 신고·제안·문의는 본인과 담당 운영진만 접근할 수 있어요. 증상 색인에서는 건강 상태에 대한 답변을 수집하지 않아요.</p><p>내 계정에서 작성한 질병평과 계정을 삭제할 수 있어요. 질병평 삭제 후에는 중복 포인트 지급을 막기 위한 최소 거래 기록이 남고, 운영 기록 및 백업은 서비스 운영에 필요한 범위에서 관리돼요.</p><Link className="text-link" href="/support#contact">개인정보 및 권리 문의</Link></section>
    <section className="panel padded" id="community"><h2>커뮤니티 규칙</h2><p>본인이 겪은 경험을 적어 주세요. 타인의 신원을 드러내는 정보, 광고, 괴롭힘, 위험한 의료 조언, 허위 경험은 신고할 수 있어요. 운영진은 사유를 남겨 질병평을 숨기거나 내릴 수 있으며, 작성자는 내 계정에서 이의를 제기할 수 있어요.</p></section>
    <section className="panel padded" id="medical"><h2>건강정보 이용</h2><p>공공기관 출처와 개인 경험이 구분되어 표시돼요. 건강 상태의 평가와 치료는 의료 전문가에게 문의해 주세요.</p></section>
  </div>;
}
