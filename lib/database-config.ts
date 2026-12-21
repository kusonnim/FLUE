// Read settings from the running server. A production build may also serve
// the offline directory when launched with both Supabase settings cleared.
export function databaseConfig(settings: NodeJS.ProcessEnv = process.env) {
  const url = settings.NEXT_PUBLIC_SUPABASE_URL;
  const key = settings.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}
