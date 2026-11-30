import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { createMockClient } from "@/lib/mock/client";
import { isMockMode } from "@/lib/mock/mode";

export function createClient(): SupabaseClient<Database> {
  if (isMockMode()) return createMockClient() as unknown as SupabaseClient<Database>;

  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
