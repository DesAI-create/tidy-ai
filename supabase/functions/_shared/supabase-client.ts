import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Client scoped to the calling user's JWT — respects RLS policies.
export function createUserClient(authHeader: string) {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );
}

// Service-role client — bypasses RLS. Only for trusted server-side flows.
export function createServiceClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
}
