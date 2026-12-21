import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { cache } from 'react';

export function databaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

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
