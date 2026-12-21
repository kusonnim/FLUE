import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { databaseConfig } from '@/lib/database-config';

export { databaseConfig };

export const db = cache(async () => {
  const config = databaseConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(items) {
        try { for (const { name, value, options } of items) cookieStore.set(name, value, options); }
        catch { /* Server Components receive refreshed cookies from the proxy. */ }
      },
    },
  });
});

export const currentUser = cache(async () => {
  const client = await db();
  if (!client) return null;
  const { data } = await client.auth.getClaims();
  return data?.claims?.sub ?? null;
});
