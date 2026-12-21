import { AuthPage } from '@/components/auth-page';
import type { Query } from '@/lib/model';
export const metadata = { title: '회원가입' };
export default async function Signup({ searchParams }: { searchParams: Promise<Query> }) {
  return <AuthPage mode="signup" query={await searchParams} />;
}
