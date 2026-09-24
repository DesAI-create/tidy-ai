import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { createUserClient } from "../_shared/supabase-client.ts";
import { hybridChunkSearch, expandWithLinkedDocs, buildSourcesAndContext } from "../_shared/retrieval.ts";

interface ChatMessage { role: "user" | "assistant"; content: string }

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages, conversationId } = await req.json() as {
      messages: ChatMessage[];
      conversationId: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(JSON.stringify({ error: "messages requis" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!conversationId) {
      return new Response(JSON.stringify({ error: "conversationId requis" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Non authentifié" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUser = createUserClient(authHeader);

    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Non authentifié" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify conversation ownership
    const { data: convo } = await supabaseUser
      .from("conversations")
      .select("id, title, project_id")
      .eq("id", conversationId)
      .maybeSingle();
    if (!convo) {
      return new Response(JSON.stringify({ error: "Conversation introuvable" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load sibling conversations context if part of a project
    let projectContext = "";
    if (convo.project_id) {
      const { data: siblings } = await supabaseUser
        .from("conversations")
        .select("id, title")
        .eq("project_id", convo.project_id)
        .neq("id", conversationId)
        .order("updated_at", { ascending: false })
        .limit(5);

      if (siblings && siblings.length > 0) {
        const sibIds = siblings.map((s) => s.id);
        const { data: sibMsgs } = await supabaseUser
          .from("conversation_messages")
          .select("conversation_id, role, content, created_at")
          .in("conversation_id", sibIds)
          .order("created_at", { ascending: true });

        const grouped: Record<string, { title: string; lines: string[] }> = {};
        siblings.forEach((s) => { grouped[s.id] = { title: s.title, lines: [] }; });
        (sibMsgs || []).forEach((m) => {
          const g = grouped[m.conversation_id];
          if (g && g.lines.length < 8) {
            g.lines.push(`${m.role}: ${String(m.content).slice(0, 400)}`);
          }
        });
        projectContext = Object.values(grouped)
          .map((g) => `### Conversation liée : "${g.title}"\n${g.lines.join("\n")}`)
          .join("\n\n");
      }
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not configured");

    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";

    // Load all completed documents (RLS-scoped)
    const { data: docs } = await supabaseUser
      .from("documents")
      .select("id, original_filename, category, summary, keywords, content_text")
      .eq("processing_status", "completed");

    let sources: { index: number; filename: string; id: string }[] = [];
    let contentContext = "";

    if (docs && docs.length > 0) {
      // Recherche hybride (semantique + lexicale, fusion RRF) — voir _shared/retrieval.ts.
      // Remplace la recherche vectorielle seule : validee empiriquement comme superieure
      // (search-eval/, 58 requetes annotees, MRR 0.983 vs 0.943 pour le vectoriel seul).
      const hybrid = await hybridChunkSearch(supabaseUser, GEMINI_API_KEY, lastUserMsg, user.id);

      if (hybrid.hit) {
        const topDocs = hybrid.topDocIds.map((id) => docs.find((d) => d.id === id)!).filter(Boolean);
        const linkedIds = await expandWithLinkedDocs(supabaseUser, hybrid.topDocIds);
        const linkedDocs = linkedIds.length > 0 ? docs.filter((d) => linkedIds.includes(d.id)) : [];
        ({ sources, contentContext } = buildSourcesAndContext(topDocs, linkedDocs, hybrid.byDocChunks));
      }

      if (!hybrid.hit) {
        const convoSnippet = messages.slice(-6).map((m) => `${m.role}: ${m.content}`).join("\n");
        const docsContext = docs.map((d, i) =>
          `[${i}] "${d.original_filename}" | Catégorie: ${d.category} | Résumé: ${d.summary} | Mots-clés: ${(d.keywords || []).join(", ")}`
        ).join("\n");

        try {
          const rankRes = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${GEMINI_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              model: "gemini-3.5-flash-lite",
              messages: [{
                role: "user",
                content: `Tu es un moteur de recherche documentaire pour une conversation en cours.\n\nContexte de la conversation (derniers échanges) :\n${convoSnippet}\n\nDernière question : "${lastUserMsg}"\n\nDocuments disponibles :\n${docsContext}\n\nRetourne les indices des documents pertinents pour répondre, avec un score (0-100).`,
              }],
              tools: [{
                type: "function",
                function: {
                  name: "rank_documents",
                  description: "Rank documents by relevance",
                  parameters: {
                    type: "object",
                    properties: {
                      rankings: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: { index: { type: "number" }, score: { type: "number" } },
                          required: ["index", "score"],
                        },
                      },
                    },
                    required: ["rankings"],
                  },
                },
              }],
              tool_choice: { type: "function", function: { name: "rank_documents" } },
            }),
          });

          if (rankRes.ok) {
            const data = await rankRes.json();
            const args = data.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
            if (args) {
              const { rankings } = JSON.parse(args);
              const top = (rankings as { index: number; score: number }[])
                .filter((r) => r.score > 20 && r.index >= 0 && r.index < docs.length)
                .sort((a, b) => b.score - a.score)
                .slice(0, 5)
                .map((r) => docs[r.index]);

              const topIds = top.map((d) => d.id);
              const { data: linkRows } = await supabaseUser
                .from("document_links")
                .select("source_document_id, target_document_id, relation_label")
                .or(`source_document_id.in.(${topIds.join(",")}),target_document_id.in.(${topIds.join(",")})`);
              const linkedIds = new Set<string>();
              (linkRows || []).forEach((l: { source_document_id: string; target_document_id: string; relation_label: string }) => {
                const other = topIds.includes(l.source_document_id) ? l.target_document_id : l.source_document_id;
                if (!topIds.includes(other)) linkedIds.add(other);
              });
              const linkedDocs = linkedIds.size > 0 ? docs.filter((d) => linkedIds.has(d.id)) : [];

              const allRelevant = [...top, ...linkedDocs];
              sources = allRelevant.map((d, i) => ({ index: i + 1, filename: d.original_filename, id: d.id }));
              contentContext = allRelevant.map((d, i) => {
                const isLinked = i >= top.length;
                const tag = isLinked ? " (lié au réseau)" : "";
                return `--- [Doc ${i + 1}] "${d.original_filename}" (catégorie: ${d.category})${tag} ---\n${(d.content_text || "").slice(0, 4000)}`;
              }).join("\n\n");
            }
          }
        } catch (e) {
          console.error("Ranking failed:", e);
        }
      }
    }

    const systemPrompt = `Tu es Tidy AI, un assistant documentaire conversationnel en français.

Règles :
- Réponds en t'appuyant en priorité sur les documents fournis.
- Croise les sources : compare, recoupe, signale les contradictions.
- Cite tes sources INLINE avec le format [Doc N] juste après chaque affirmation factuelle.
- Si la question est une suite/reformulation d'un échange précédent, garde le fil et reste cohérent.
- Si l'info n'est pas dans les documents, dis-le clairement et propose éventuellement comment l'utilisateur peut la fournir.
- Réponses claires, concises, structurées (listes à puces si pertinent).

${projectContext ? `\nContexte des conversations liées dans le même projet :\n${projectContext}\n` : ""}
${contentContext ? `Documents pertinents pour cette question :\n${contentContext}` : "Aucun document pertinent trouvé. Réponds sur la base de la conversation seule."}`;

    // ── STREAMING SETUP ──────────────────────────────────────────────
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();

    const streamResponse = new Response(readable, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
      },
    });

    // Run the streaming logic asynchronously (don't await)
    (async () => {
      try {
        // 1. Send sources immediately so the UI can reference them
        await writer.write(encoder.encode(`event: sources\ndata: ${JSON.stringify(sources)}\n\n`));

        // 2. Call LLM with stream: true
        const answerRes = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${GEMINI_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "gemini-3.5-flash-lite",
            stream: true,
            messages: [
              { role: "system", content: systemPrompt },
              ...messages,
            ],
          }),
        });

        if (!answerRes.ok) {
          const errMsg = answerRes.status === 429
            ? "Trop de requêtes, réessaie dans un instant."
            : answerRes.status === 402
            ? "Crédits IA épuisés. Ajoute des crédits dans ton espace Lovable."
            : `Erreur IA (${answerRes.status})`;
          await writer.write(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: errMsg })}\n\n`));
          await writer.close();
          return;
        }

        // 3. Pipe SSE chunks from Gemini to client
        let fullAnswer = "";
        const reader = answerRes.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const payload = line.slice(6).trim();
            if (payload === "[DONE]") continue;
            try {
              const parsed = JSON.parse(payload);
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                fullAnswer += delta;
                await writer.write(encoder.encode(`data: ${JSON.stringify({ content: delta })}\n\n`));
              }
            } catch { /* ignore malformed chunks */ }
          }
        }

        // 4. Persist user + assistant messages to DB
        const userMsg = messages[messages.length - 1];
        await supabaseUser.from("conversation_messages").insert([
          { conversation_id: conversationId, user_id: user.id, role: "user", content: userMsg.content, sources: [] },
          { conversation_id: conversationId, user_id: user.id, role: "assistant", content: fullAnswer, sources },
        ]);

        // 5. Touch conversation + auto-title on first message
        const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (convo.title === "Nouvelle conversation") {
          updates.title = userMsg.content.slice(0, 60);
        }
        await supabaseUser.from("conversations").update(updates).eq("id", conversationId);

        // 6. Signal end of stream
        await writer.write(encoder.encode(`data: [DONE]\n\n`));
      } catch (err) {
        console.error("stream error:", err);
        try {
          await writer.write(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: "Erreur interne du serveur" })}\n\n`));
        } catch { /* ignore */ }
      } finally {
        try { await writer.close(); } catch { /* ignore */ }
      }
    })();

    return streamResponse;

  } catch (error) {
    console.error("chat error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
