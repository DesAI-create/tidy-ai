import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { createUserClient } from "../_shared/supabase-client.ts";

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { sessionId, queryMessageId } = await req.json() as { sessionId: string; queryMessageId: string };
    if (!sessionId || !queryMessageId) return jsonError("sessionId et queryMessageId requis", 400);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonError("Non authentifié", 401);

    const supabaseUser = createUserClient(authHeader);
    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) return jsonError("Non authentifié", 401);

    const { data: session } = await supabaseUser
      .from("query_sessions")
      .select("id, sandbox_session_id")
      .eq("id", sessionId)
      .maybeSingle();
    if (!session || !session.sandbox_session_id) return jsonError("Session introuvable", 404);

    const { data: message } = await supabaseUser
      .from("query_messages")
      .select("id, role, result_preview")
      .eq("id", queryMessageId)
      .eq("session_id", sessionId)
      .maybeSingle();
    if (!message || message.role !== "assistant" || !message.result_preview) {
      return jsonError("Aucun résultat exportable pour ce message", 400);
    }

    const SANDBOX_URL = Deno.env.get("EXCEL_SANDBOX_URL");
    const SANDBOX_SECRET = Deno.env.get("SANDBOX_SHARED_SECRET");
    if (!SANDBOX_URL || !SANDBOX_SECRET) throw new Error("Sandbox not configured");

    const exportRes = await fetch(`${SANDBOX_URL}/v1/export`, {
      method: "POST",
      headers: { "X-Sandbox-Secret": SANDBOX_SECRET, "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
      body: JSON.stringify({ sandbox_session_id: session.sandbox_session_id }),
    });
    if (!exportRes.ok) return jsonError("Échec de l'export du fichier", 502);
    const fileBytes = new Uint8Array(await exportRes.arrayBuffer());

    const filePath = `${queryMessageId}.xlsx`;
    const { error: uploadError } = await supabaseUser.storage
      .from("query-results")
      .upload(filePath, fileBytes, {
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        upsert: true,
      });
    if (uploadError) throw uploadError;

    await supabaseUser.from("query_messages").update({ export_file_path: filePath }).eq("id", queryMessageId);

    const { data: publicUrlData } = supabaseUser.storage.from("query-results").getPublicUrl(filePath);

    return new Response(JSON.stringify({ publicUrl: publicUrlData.publicUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("query-excel-export error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
});
