import { AuthPage } from '@/components/auth-page';
import type { Query } from '@/lib/model';
export const metadata = { title: '로그인' };
export default async function Login({ searchParams }: { searchParams: Promise<Query> }) {
  return <AuthPage mode="login" query={await searchParams} />;
}
