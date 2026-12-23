import { AuthPage } from '@/components/auth-page';
import { redirect } from 'next/navigation';
import { authMailEnabled } from '@/lib/database-config';
export const metadata = { title: '비밀번호 재설정' };
export default function ForgotPassword() {
  if (!authMailEnabled()) redirect('/login');
  return <AuthPage mode="forgot" />;
}
