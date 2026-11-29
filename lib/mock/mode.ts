/**
 * Dummy-data mode. Set NEXT_PUBLIC_MONOLOG_DATA_SOURCE=mock to run the whole app against an
 * in-memory store instead of Supabase. Unset it (the default) and the real database is used.
 * The flag is NEXT_PUBLIC_ so server and browser code agree on which backend is active.
 */
export function isMockMode() {
  return process.env.NEXT_PUBLIC_MONOLOG_DATA_SOURCE === "mock";
}

export const MOCK_USER_ID = "00000000-0000-4000-8000-000000000001";
export const MOCK_USER_EMAIL = "demo@monolog.local";
