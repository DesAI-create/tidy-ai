import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { createServiceClient, createUserClient } from "../_shared/supabase-client.ts";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CSV_MIME = "text/csv";
const SUPPORTED_MIME_TYPES = [XLSX_MIME, CSV_MIME];
const GEMINI_MODEL = "gemini-3.5-flash-lite";

interface QueryMessageRow {
  role: "user" | "assistant";
  content: string;
  generated_code: string | null;
}

interface GeneratedQuery {
  explanation: string;
  code: string;
}

interface SandboxResult {
  columns: string[];
  rows: unknown[][];
  total_rows: number;
  truncated: boolean;
}

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function callGeminiForCode(params: {
  geminiApiKey: string;
  schema: unknown;
  history: QueryMessageRow[];
  question: string;
  priorError?: string;
}): Promise<GeneratedQuery> {
  const historySnippet = params.history
    .slice(-12)
    .map((m) => (m.role === "user" ? `Question : ${m.content}` : `Explication : ${m.content}${m.generated_code ? `\nCode : ${m.generated_code}` : ""}`))
    .join("\n\n");

  const prompt = `Tu es un assistant qui traduit des questions en langage naturel en code pandas, pour analyser un fichier Excel déjà chargé dans une variable "df".

Schéma actuel du DataFrame :
${JSON.stringify(params.schema, null, 2)}

${historySnippet ? `Historique de la conversation sur ce fichier :\n${historySnippet}\n` : ""}
Nouvelle question de l'utilisateur : "${params.question}"

${params.priorError ? `Le code précédent a échoué avec l'erreur suivante : "${params.priorError}". Corrige le code en conséquence.\n` : ""}
Règles :
- Le DataFrame "df" existe déjà et contient l'état actuel (résultat des questions précédentes le cas échéant) — ne recharge pas le fichier, pars de "df" tel quel.
- Le code doit réassigner le résultat final dans la variable "df".
- N'utilise que pandas (pd), numpy (np), et les modules standards autorisés (datetime, math, re, io).
- explanation : une phrase claire en français de ce que le code va faire, à afficher AVANT l'exécution.
- code : uniquement du code Python, sans balises markdown, sans commentaires superflus.`;

  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${params.geminiApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      messages: [{ role: "user", content: prompt }],
      tools: [{
        type: "function",
        function: {
          name: "generate_pandas_query",
          description: "Génère le code pandas et son explication pour répondre à la question",
          parameters: {
            type: "object",
            properties: {
              explanation: { type: "string", description: "Explication en français, claire, de ce que le code va faire" },
              code: { type: "string", description: "Code pandas à exécuter, utilise la variable df existante" },
            },
            required: ["explanation", "code"],
          },
        },
      }],
      tool_choice: { type: "function", function: { name: "generate_pandas_query" } },
    }),
  });

  if (!res.ok) throw new Error(`Erreur IA (${res.status})`);
  const data = await res.json();
  const args = data.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  if (!args) throw new Error("Réponse IA invalide");
  return JSON.parse(args) as GeneratedQuery;
}

async function callSandboxExecute(sandboxUrl: string, sandboxSecret: string, sandboxSessionId: string, code: string) {
  const res = await fetch(`${sandboxUrl}/v1/execute`, {
    method: "POST",
    headers: { "X-Sandbox-Secret": sandboxSecret, "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
    body: JSON.stringify({ sandbox_session_id: sandboxSessionId, code }),
  });
  const body = await res.json();
  if (!res.ok) {
    const detail = body?.detail ?? body;
    throw { message: detail?.error ?? "Erreur d'exécution", errorType: detail?.error_type ?? "execution" };
  }
  return body as SandboxResult;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { sessionId, question } = await req.json() as { sessionId: string; question: string };
    if (!sessionId) return jsonError("sessionId requis", 400);
    if (!question || !question.trim()) return jsonError("question requise", 400);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonError("Non authentifié", 401);

    const supabaseUser = createUserClient(authHeader);
    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) return jsonError("Non authentifié", 401);

    const { data: session } = await supabaseUser
      .from("query_sessions")
      .select("*, documents(id, file_path, file_type, original_filename)")
      .eq("id", sessionId)
      .maybeSingle();
    if (!session) return jsonError("Session introuvable", 404);
    if (!SUPPORTED_MIME_TYPES.includes(session.documents?.file_type)) {
      return jsonError("Le document doit être un fichier Excel (.xlsx) ou CSV", 400);
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not configured");
    const SANDBOX_URL = Deno.env.get("EXCEL_SANDBOX_URL");
    const SANDBOX_SECRET = Deno.env.get("SANDBOX_SHARED_SECRET");
    if (!SANDBOX_URL || !SANDBOX_SECRET) throw new Error("Sandbox not configured");

    const { data: history } = await supabaseUser
      .from("query_messages")
      .select("role, content, generated_code, created_at")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });
    const isFirstTurn = !history || history.length === 0;

    let sandboxSessionId = session.sandbox_session_id as string | null;
    let schemaSnapshot = session.schema_snapshot;

    if (isFirstTurn) {
      const serviceClient = createServiceClient();
      const { data: fileBlob, error: downloadError } = await serviceClient.storage
        .from("documents")
        .download(session.documents.file_path);
      if (downloadError || !fileBlob) throw new Error("Impossible de télécharger le fichier");

      const form = new FormData();
      form.append("file", fileBlob, session.documents.original_filename);

      const inspectRes = await fetch(`${SANDBOX_URL}/v1/inspect`, {
        method: "POST",
        headers: { "X-Sandbox-Secret": SANDBOX_SECRET, "ngrok-skip-browser-warning": "true" },
        body: form,
      });
      if (!inspectRes.ok) {
        const body = await inspectRes.json().catch(() => ({}));
        throw new Error(body?.detail ?? "Impossible d'analyser le fichier Excel");
      }
      const inspectData = await inspectRes.json();
      sandboxSessionId = inspectData.sandbox_session_id;
      schemaSnapshot = inspectData;

      await supabaseUser.from("query_sessions").update({
        sandbox_session_id: sandboxSessionId,
        schema_snapshot: schemaSnapshot,
      }).eq("id", sessionId);
    }

    // ── STREAMING SETUP ──────────────────────────────────────────────
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();
    const send = (event: string, data: unknown) =>
      writer.write(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

    const streamResponse = new Response(readable, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
      },
    });

    (async () => {
      try {
        let generated = await callGeminiForCode({
          geminiApiKey: GEMINI_API_KEY,
          schema: schemaSnapshot,
          history: (history || []) as QueryMessageRow[],
          question,
        });
        await send("understanding", { text: generated.explanation });
        await send("code", { code: generated.code });

        let result: SandboxResult;
        let finalError: { message: string; errorType: string } | null = null;

        try {
          result = await callSandboxExecute(SANDBOX_URL, SANDBOX_SECRET, sandboxSessionId!, generated.code);
        } catch (firstErr) {
          const err = firstErr as { message: string; errorType: string };
          // One bounded retry: feed the pandas error back to Gemini and try once more.
          try {
            generated = await callGeminiForCode({
              geminiApiKey: GEMINI_API_KEY,
              schema: schemaSnapshot,
              history: (history || []) as QueryMessageRow[],
              question,
              priorError: err.message,
            });
            await send("code", { code: generated.code });
            result = await callSandboxExecute(SANDBOX_URL, SANDBOX_SECRET, sandboxSessionId!, generated.code);
          } catch (secondErr) {
            finalError = secondErr as { message: string; errorType: string };
            result = { columns: [], rows: [], total_rows: 0, truncated: false };
          }
        }

        if (finalError) {
          await send("error", { error: finalError.message });
          await supabaseUser.from("query_messages").insert([
            { session_id: sessionId, user_id: user.id, role: "user", content: question },
            {
              session_id: sessionId, user_id: user.id, role: "assistant",
              content: generated.explanation, generated_code: generated.code,
              error_message: finalError.message,
            },
          ]);
        } else {
          await send("result", result!);
          await supabaseUser.from("query_messages").insert([
            { session_id: sessionId, user_id: user.id, role: "user", content: question },
            {
              session_id: sessionId, user_id: user.id, role: "assistant",
              content: generated.explanation, generated_code: generated.code,
              result_preview: result!,
            },
          ]);
        }

        const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (session.title === "Nouvelle analyse") updates.title = question.slice(0, 60);
        await supabaseUser.from("query_sessions").update(updates).eq("id", sessionId);

        await writer.write(encoder.encode(`data: [DONE]\n\n`));
      } catch (err) {
        console.error("query-excel stream error:", err);
        try {
          await send("error", { error: "Erreur interne du serveur" });
        } catch { /* ignore */ }
      } finally {
        try { await writer.close(); } catch { /* ignore */ }
      }
    })();

    return streamResponse;
  } catch (error) {
    console.error("query-excel error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
});
