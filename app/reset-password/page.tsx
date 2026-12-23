import { redirect } from 'next/navigation';
import { AuthPage } from '@/components/auth-page';
import { currentUser } from '@/lib/supabase';
import { authMailEnabled } from '@/lib/database-config';
export const metadata = { title: '새 비밀번호 설정' };
export default async function ResetPassword() {
  if (!authMailEnabled()) redirect('/login');
  if (!await currentUser()) redirect('/forgot-password');
  return <AuthPage mode="update" />;
}
