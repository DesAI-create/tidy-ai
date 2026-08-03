import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface DocumentRow {
  id: string;
  original_filename: string;
  category: string;
  summary: string;
  keywords: string[];
  content_text: string;
  processing_status: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { query } = await req.json();
    if (!query || !query.trim()) {
      return new Response(JSON.stringify({ results: [], answer: null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use the user's JWT to respect RLS policies
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Non authentifié", results: [], answer: null }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Non authentifié", results: [], answer: null }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: docs, error } = await supabaseUser
      .from("documents")
      .select("*")
      .eq("processing_status", "completed");

    if (error) throw error;
    if (!docs || docs.length === 0) {
      return new Response(JSON.stringify({ results: [], answer: null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not configured");

    let results: (DocumentRow & { relevance_score: number })[] = [];
    let contentContext = "";
    let sources: { index: number; filename: string; id: string }[] = [];
    let vectorHit = false;

    // ── VECTOR SEARCH (pgvector) ─────────────────────────────────────
    try {
      const embRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:embedContent?key=${GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "models/gemini-embedding-2",
            content: { parts: [{ text: query }] },
          }),
        }
      );
      if (embRes.ok) {
        const embData = await embRes.json();
        const queryEmbedding = embData?.embedding?.values;
        if (queryEmbedding && queryEmbedding.length > 0) {
          const { data: chunks } = await supabaseUser.rpc("match_chunks", {
            query_embedding: `[${queryEmbedding.join(",")}]`,
            match_threshold: 0.45,
            match_count: 12,
            p_user_id: user.id,
          });
          if (chunks && chunks.length > 0) {
            vectorHit = true;
            const byDoc: Record<string, { docId: string; chunks: string[]; bestSim: number }> = {};
            for (const c of chunks) {
              if (!byDoc[c.document_id]) {
                byDoc[c.document_id] = { docId: c.document_id, chunks: [], bestSim: c.similarity };
              }
              byDoc[c.document_id].chunks.push(c.content);
              byDoc[c.document_id].bestSim = Math.max(byDoc[c.document_id].bestSim, c.similarity);
            }
            const topDocEntries = Object.values(byDoc)
              .sort((a, b) => b.bestSim - a.bestSim)
              .slice(0, 5);

            const topDocIds = topDocEntries.map((e) => e.docId);
            const topDocs = topDocIds.map((id) => docs.find((d) => d.id === id)!).filter(Boolean);

            results = topDocs.map((d) => {
              const entry = byDoc[d.id];
              return { ...d, relevance_score: Math.round(entry.bestSim * 100) };
            });

            // Graph RAG — expand with linked documents
            const { data: linkRows } = await supabaseUser
              .from("document_links")
              .select("source_document_id, target_document_id, relation_label")
              .or(`source_document_id.in.(${topDocIds.join(",")}),target_document_id.in.(${topDocIds.join(",")})`);
            const linkedIds = new Set<string>();
            (linkRows || []).forEach((l: { source_document_id: string; target_document_id: string; relation_label: string }) => {
              const other = topDocIds.includes(l.source_document_id) ? l.target_document_id : l.source_document_id;
              if (!topDocIds.includes(other)) linkedIds.add(other);
            });
            const linkedDocs = linkedIds.size > 0 ? docs.filter((d) => linkedIds.has(d.id)) : [];

            const allRelevant = [...topDocs, ...linkedDocs];
            sources = allRelevant.map((d, i) => ({ index: i + 1, filename: d.original_filename, id: d.id }));
            contentContext = allRelevant.map((d, i) => {
              const isLinked = i >= topDocs.length;
              const tag = isLinked ? " (lié au réseau)" : "";
              const entry = byDoc[d.id];
              const text = entry ? entry.chunks.join("\n\n") : (d.content_text || "").slice(0, 4000);
              return `--- [Doc ${i + 1}] "${d.original_filename}" (catégorie: ${d.category})${tag} ---\n${text}`;
            }).join("\n\n");
          }
        }
      }
    } catch (vecErr) {
      console.error("Vector search failed in search-documents, falling back:", vecErr);
    }

    // ── FALLBACK: LLM/Text-based ranking if vector search yields no hits ──────────────────
    if (!vectorHit) {
      const docsContext = docs.map((d, i) =>
        `[${i}] "${d.original_filename}" | Catégorie: ${d.category} | Résumé: ${d.summary} | Mots-clés: ${(d.keywords || []).join(", ")}`
      ).join("\n");

      // Step 1: Rank documents
      const aiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GEMINI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemini-3.5-flash-lite",
          messages: [{
            role: "user",
            content: `Tu es un moteur de recherche documentaire. L'utilisateur cherche: "${query}"

Documents disponibles:
${docsContext}

Retourne les indices des documents pertinents avec un score de pertinence (0-100).`,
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
                      properties: {
                        index: { type: "number" },
                        score: { type: "number" },
                      },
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

      if (aiResponse.ok) {
        const aiData = await aiResponse.json();
        const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
        let rankings: { index: number; score: number }[] = [];
        if (toolCall?.function?.arguments) {
          const parsed = JSON.parse(toolCall.function.arguments);
          rankings = parsed.rankings || [];
        }
        results = rankings
          .filter((r) => r.score > 10 && r.index >= 0 && r.index < docs.length)
          .sort((a, b) => b.score - a.score)
          .map((r) => ({ ...docs[r.index], relevance_score: r.score }));
      } else {
        const q = query.toLowerCase();
        results = docs
          .map((d) => {
            const searchText = `${d.original_filename} ${d.summary} ${(d.keywords || []).join(" ")} ${d.category} ${d.content_text}`.toLowerCase();
            const words = q.split(/\s+/);
            const matchCount = words.filter((w) => searchText.includes(w)).length;
            return { ...d, relevance_score: Math.round((matchCount / words.length) * 100) };
          })
          .filter((d) => d.relevance_score > 0)
          .sort((a, b) => b.relevance_score - a.relevance_score);
      }

      if (results.length > 0) {
        const topDocs = results.slice(0, 5);
        sources = topDocs.map((d, i) => ({ index: i + 1, filename: d.original_filename, id: d.id }));
        contentContext = topDocs.map((d, i) =>
          `--- [Doc ${i + 1}] "${d.original_filename}" (catégorie: ${d.category}) ---\n${(d.content_text || "").slice(0, 4000)}`
        ).join("\n\n");
      }
    }

    // Step 2: Generate AI answer synthesizing across multiple documents
    let answer: string | null = null;
    if (results.length > 0 && contentContext) {
      try {
        const answerResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${GEMINI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gemini-3.5-flash-lite",
            messages: [{
              role: "system",
              content: `Tu es un assistant documentaire qui synthétise l'information à travers PLUSIEURS documents pour répondre à l'utilisateur.

Règles strictes :
- Réponds UNIQUEMENT à partir du contenu fourni.
- Croise activement les informations entre les documents : compare, recoupe, combine, signale les contradictions ou complémentarités.
- Cite tes sources INLINE avec le format [Doc N] juste après chaque affirmation issue d'un document (ex: "Le contrat expire en 2026 [Doc 2].").
- Si plusieurs documents confirment la même info, cite-les tous : [Doc 1][Doc 3].
- Structure ta réponse en français, claire et concise. Utilise des listes à puces si pertinent.
- Si l'info n'est pas dans les documents, dis-le explicitement.`,
            }, {
              role: "user",
              content: `Question : "${query}"\n\nDocuments à analyser et croiser :\n${contentContext}`,
            }],
          }),
        });

        if (answerResponse.ok) {
          const answerData = await answerResponse.json();
          answer = answerData.choices?.[0]?.message?.content || null;
        } else if (answerResponse.status === 429) {
          console.warn("Rate limited on answer generation");
        } else if (answerResponse.status === 402) {
          console.warn("Payment required for answer generation");
        }
      } catch (e) {
        console.error("Answer generation failed:", e);
      }
    }

    return new Response(JSON.stringify({ results, answer, sources }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("search error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error", results: [], answer: null }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
