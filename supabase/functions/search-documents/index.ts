import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { createUserClient } from "../_shared/supabase-client.ts";
import { hybridChunkSearch, expandWithLinkedDocs, buildSourcesAndContext } from "../_shared/retrieval.ts";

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

    const supabaseUser = createUserClient(authHeader);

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

    // ── RECHERCHE HYBRIDE (semantique + lexicale, fusion RRF) ─────────
    // Remplace la recherche vectorielle seule : validee empiriquement comme
    // superieure (search-eval/, 58 requetes annotees, MRR 0.983 vs 0.943).
    const hybrid = await hybridChunkSearch(supabaseUser, GEMINI_API_KEY, query, user.id);

    if (hybrid.hit) {
      const topDocs = hybrid.topDocIds.map((id) => docs.find((d) => d.id === id)!).filter(Boolean);
      // Les scores fusionnes bruts (RRF) sont minuscules — displayScores les
      // reetalonne en pourcentage affichable, voir normalizeFusedScores dans retrieval.ts.
      results = topDocs.map((d) => ({ ...d, relevance_score: hybrid.displayScores.get(d.id) ?? 0 }));

      const linkedIds = await expandWithLinkedDocs(supabaseUser, hybrid.topDocIds);
      const linkedDocs = linkedIds.length > 0 ? docs.filter((d) => linkedIds.includes(d.id)) : [];
      ({ sources, contentContext } = buildSourcesAndContext(topDocs, linkedDocs, hybrid.byDocChunks));
    }

    // ── FALLBACK: LLM/Text-based ranking if hybrid search yields no hits ──────────────────
    if (!hybrid.hit) {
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
            const matchCount = words.filter((w: string) => searchText.includes(w)).length;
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
