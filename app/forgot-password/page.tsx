import { AuthPage } from '@/components/auth-page';
export const metadata = { title: '비밀번호 재설정' };
export default function ForgotPassword() { return <AuthPage mode="forgot" />; }
