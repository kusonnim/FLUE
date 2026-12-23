// Read settings from the running server. A production build may also serve
// the offline directory when launched with both Supabase settings cleared.
export function databaseConfig(settings: NodeJS.ProcessEnv = process.env) {
  const url = settings.NEXT_PUBLIC_SUPABASE_URL;
  const key = settings.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

// The local Supabase stack includes Mailpit. Hosted email flows are opt-in.
export function authMailEnabled(settings: NodeJS.ProcessEnv = process.env) {
  const mode = settings.FLUE_AUTH_MAIL_MODE;
  if (mode) return mode === 'verified';
  return /^http:\/\/(localhost|127\.0\.0\.1):\d+\/?$/.test(settings.NEXT_PUBLIC_SUPABASE_URL ?? '');
}
