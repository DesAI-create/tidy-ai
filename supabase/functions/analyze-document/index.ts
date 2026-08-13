import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import JSZip from "https://esm.sh/jszip@3.10.1";
import { encodeBase64 } from "jsr:@std/encoding/base64";
import { corsHeaders } from "../_shared/cors.ts";
import { createServiceClient } from "../_shared/supabase-client.ts";

// Extract text from DOCX (Office Open XML)
async function extractDocxText(data: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(data);
  const docXml = await zip.file("word/document.xml")?.async("text");
  if (!docXml) return "";
  // Strip XML tags, keep text content
  return docXml
    .replace(/<w:br[^>]*\/>/gi, "\n")
    .replace(/<w:p[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Extract text from XLSX
async function extractXlsxText(data: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(data);
  
  // Get shared strings
  const sharedStringsXml = await zip.file("xl/sharedStrings.xml")?.async("text");
  const sharedStrings: string[] = [];
  if (sharedStringsXml) {
    const matches = sharedStringsXml.matchAll(/<t[^>]*>([^<]*)<\/t>/gi);
    for (const m of matches) {
      sharedStrings.push(m[1]);
    }
  }

  // Parse sheets
  const lines: string[] = [];
  const sheetFiles = Object.keys(zip.files).filter(f => f.match(/^xl\/worksheets\/sheet\d+\.xml$/));
  
  for (const sheetFile of sheetFiles.sort()) {
    const sheetXml = await zip.file(sheetFile)?.async("text");
    if (!sheetXml) continue;
    
    const rows = sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/gi);
    for (const row of rows) {
      const cells = row[1].matchAll(/<c[^>]*(?:t="s"[^>]*)?>([\s\S]*?)<\/c>/gi);
      const cellValues: string[] = [];
      for (const cell of cells) {
        const cellTag = cell[0];
        const valueMatch = cell[1].match(/<v>([^<]*)<\/v>/);
        if (valueMatch) {
          const isShared = cellTag.includes('t="s"');
          const val = isShared ? (sharedStrings[parseInt(valueMatch[1])] || valueMatch[1]) : valueMatch[1];
          cellValues.push(val);
        }
      }
      if (cellValues.length > 0) lines.push(cellValues.join(" | "));
    }
  }
  return lines.join("\n").trim();
}

// Extract text from PPTX
async function extractPptxText(data: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(data);
  const slideFiles = Object.keys(zip.files)
    .filter(f => f.match(/^ppt\/slides\/slide\d+\.xml$/))
    .sort();
  
  const slides: string[] = [];
  for (const slideFile of slideFiles) {
    const slideXml = await zip.file(slideFile)?.async("text");
    if (!slideXml) continue;
    const text = slideXml
      .replace(/<a:p[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (text) slides.push(text);
  }
  return slides.join("\n\n---\n\n").trim();
}

// Use AI to extract text from PDF via Gemini Vision
async function extractPdfTextViaAI(data: ArrayBuffer, filename: string, apiKey: string): Promise<string> {
  const uint8 = new Uint8Array(data);
  const base64 = encodeBase64(uint8);

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gemini-3.5-flash-lite",
      messages: [{
        role: "user",
        content: [
          {
            type: "text",
            text: `Extrais tout le texte contenu dans ce document PDF. Retourne uniquement le texte brut, sans commentaire ni formatage supplémentaire. Conserve la structure (paragraphes, listes, titres) autant que possible.`
          },
          {
            type: "image_url",
            image_url: {
              url: `data:application/pdf;base64,${base64}`
            }
          }
        ]
      }],
    }),
  });

  if (!response.ok) {
    console.error("PDF extraction AI error:", response.status);
    return `[PDF: ${filename} - extraction échouée]`;
  }

  const aiData = await response.json();
  return aiData.choices?.[0]?.message?.content || "";
}

// Describe image content via Gemini Vision
async function describeImageViaAI(data: ArrayBuffer, mimeType: string, filename: string, apiKey: string): Promise<string> {
  const uint8 = new Uint8Array(data);
  const base64 = encodeBase64(uint8);

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gemini-3.5-flash-lite",
      messages: [{
        role: "user",
        content: [
          {
            type: "text",
            text: `Analyse cette image en détail et fournis une description complète en français. Inclus :
1. Une description visuelle générale (scène, contexte, ambiance)
2. Tout texte visible (OCR complet, mot pour mot)
3. Les objets, personnes, lieux identifiables
4. Les éléments graphiques importants (logos, schémas, tableaux, graphiques)
5. Les couleurs dominantes et le style si pertinent

Retourne uniquement la description textuelle, structurée et exhaustive, sans préambule.`
          },
          { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }
        ]
      }],
    }),
  });

  if (!response.ok) {
    console.error("Image description AI error:", response.status, await response.text());
    return `[Image: ${filename} - description échouée]`;
  }

  const aiData = await response.json();
  const description = aiData.choices?.[0]?.message?.content || "";
  return `[Image: ${filename}]\n\n${description}`;
}

// Transcribe audio/video via Gemini
async function transcribeMediaViaAI(data: ArrayBuffer, mimeType: string, filename: string, apiKey: string): Promise<string> {
  const uint8 = new Uint8Array(data);
  let binary = "";
  // Process in chunks to avoid stack overflow for large files
  const chunkSize = 32768;
  for (let i = 0; i < uint8.length; i += chunkSize) {
    const chunk = uint8.subarray(i, Math.min(i + chunkSize, uint8.length));
    for (let j = 0; j < chunk.length; j++) {
      binary += String.fromCharCode(chunk[j]);
    }
  }
  const base64 = btoa(binary);

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gemini-3.5-flash-lite",
      messages: [{
        role: "user",
        content: [
          {
            type: "text",
            text: `Transcris intégralement le contenu audio/vidéo de ce fichier. Retourne uniquement la transcription textuelle complète, sans commentaire. Si plusieurs locuteurs sont présents, indique les changements de locuteur. Conserve la ponctuation.`
          },
          {
            type: "image_url",
            image_url: {
              url: `data:${mimeType};base64,${base64}`
            }
          }
        ]
      }],
    }),
  });

  if (!response.ok) {
    console.error("Media transcription AI error:", response.status, await response.text());
    return `[${filename} - transcription échouée]`;
  }

  const aiData = await response.json();
  return aiData.choices?.[0]?.message?.content || "";
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let documentId: string | undefined;

  try {
    const json = await req.json();
    documentId = json.documentId;
    if (!documentId) throw new Error("documentId is required");

    const supabase = createServiceClient();

    // Update status to processing
    await supabase.from("documents").update({ processing_status: "processing" }).eq("id", documentId);

    // Get document
    const { data: doc, error: docError } = await supabase
      .from("documents")
      .select("*")
      .eq("id", documentId)
      .single();
    if (docError || !doc) throw new Error("Document not found");

    // Download file
    const { data: fileData } = await supabase.storage.from("documents").download(doc.file_path);
    if (!fileData) throw new Error("Could not download file");

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not configured");

    // Extract text based on file type
    let textContent = "";
    const arrayBuffer = await fileData.arrayBuffer();

    if (doc.file_type === "text/plain" || doc.file_type === "text/markdown" || doc.file_type === "text/csv") {
      textContent = await fileData.text();
    } else if (doc.file_type === "application/pdf") {
      textContent = await extractPdfTextViaAI(arrayBuffer, doc.original_filename, GEMINI_API_KEY);
    } else if (doc.file_type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      textContent = await extractDocxText(arrayBuffer);
    } else if (doc.file_type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
      textContent = await extractXlsxText(arrayBuffer);
    } else if (doc.file_type === "application/vnd.openxmlformats-officedocument.presentationml.presentation") {
      textContent = await extractPptxText(arrayBuffer);
    } else if (doc.file_type.startsWith("audio/") || doc.file_type.startsWith("video/")) {
      textContent = await transcribeMediaViaAI(arrayBuffer, doc.file_type, doc.original_filename, GEMINI_API_KEY);
    } else if (doc.file_type.startsWith("image/")) {
      textContent = await describeImageViaAI(arrayBuffer, doc.file_type, doc.original_filename, GEMINI_API_KEY);
    } else {
      textContent = `[Fichier non supporté: ${doc.original_filename}]`;
    }

    console.log(`Extracted ${textContent.length} chars from ${doc.original_filename} (${doc.file_type})`);

    // ── PARALLEL PROCESSING: AI Metadata & Embeddings ─────────────────────────────
    
    const aiAnalysisPromise = (async () => {
      const prompt = `Tu es un assistant d'analyse documentaire. Analyse le document suivant et retourne un JSON structuré.

Nom du fichier: ${doc.original_filename}
Type: ${doc.file_type}
Contenu (extrait): ${textContent.slice(0, 8000)}

Retourne UNIQUEMENT un objet JSON avec:
- summary: résumé en 2-3 phrases en français
- keywords: tableau de 5-10 mots-clés pertinents en français
- category: une catégorie parmi [juridique, finance, personnel, technique, administratif, commercial, médical, éducation, autre]
- entities: objet avec dates (tableau de dates trouvées), persons (tableau de noms de personnes), amounts (tableau de montants financiers)

Si le contenu est insuffisant, génère des métadonnées basées sur le nom du fichier.`;

      const aiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GEMINI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemini-3.5-flash-lite",
          messages: [{ role: "user", content: prompt }],
          tools: [{
            type: "function",
            function: {
              name: "analyze_document",
              description: "Structured document analysis",
              parameters: {
                type: "object",
                properties: {
                  summary: { type: "string" },
                  keywords: { type: "array", items: { type: "string" } },
                  category: { type: "string" },
                  entities: {
                    type: "object",
                    properties: {
                      dates: { type: "array", items: { type: "string" } },
                      persons: { type: "array", items: { type: "string" } },
                      amounts: { type: "array", items: { type: "string" } },
                    },
                  },
                },
                required: ["summary", "keywords", "category", "entities"],
              },
            },
          }],
          tool_choice: { type: "function", function: { name: "analyze_document" } },
        }),
      });

      if (!aiResponse.ok) {
        const errText = await aiResponse.text();
        console.error("AI error:", aiResponse.status, errText);
        throw new Error(`AI analysis failed: ${aiResponse.status}`);
      }

      const aiData = await aiResponse.json();
      const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
      
      let analysis;
      if (toolCall?.function?.arguments) {
        analysis = JSON.parse(toolCall.function.arguments);
      } else {
        const content = aiData.choices?.[0]?.message?.content || "";
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
      }

      if (!analysis) throw new Error("Could not parse AI response");
      return analysis;
    })();

    const embeddingsPromise = (async () => {
      // Tracked explicitly and written to documents.chunking_status/chunk_count/
      // chunking_error at the end (see 20260812000000_chunking_status.sql) - this
      // step used to fail completely silently (e.g. a transient Gemini rate limit
      // during a batch re-analysis left a document's chunk_count at 0 with no
      // trace anywhere), which cost real debugging time to track down by hand.
      let expectedChunks = 0;
      let insertedChunks = 0;
      let statusError: string | null = null;

      try {
        await supabase.from("document_chunks").delete().eq("document_id", documentId);

        const CHUNK_SIZE = 1000;
        const CHUNK_OVERLAP = 200;
        const chunks: string[] = [];

        let start = 0;
        while (start < textContent.length) {
          const end = Math.min(start + CHUNK_SIZE, textContent.length);
          const chunk = textContent.slice(start, end).trim();
          if (chunk.length > 50) { // skip very short fragments
            chunks.push(chunk);
          }
          if (end >= textContent.length) break;
          start += CHUNK_SIZE - CHUNK_OVERLAP;
        }
        expectedChunks = chunks.length;

        console.log(`Chunking: ${chunks.length} chunks from ${textContent.length} chars`);

        if (chunks.length > 0) {
          // Generate embeddings in batches of 20
          const BATCH_SIZE = 20;
          const allRows: { document_id: string; user_id: string; chunk_index: number; content: string; embedding: string }[] = [];
          const failedIndexes: number[] = [];

          for (let batchStart = 0; batchStart < chunks.length; batchStart += BATCH_SIZE) {
            const batch = chunks.slice(batchStart, batchStart + BATCH_SIZE);
            const embeddingPromises = batch.map(async (chunk, idxInBatch) => {
              const globalIdx = batchStart + idxInBatch;
              try {
                const embRes = await fetch(
                  `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:embedContent?key=${GEMINI_API_KEY}`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      model: "models/gemini-embedding-2",
                      content: { parts: [{ text: chunk }] },
                      // gemini-embedding-2 defaults to 3072 dims; document_chunks.embedding
                      // is vector(768) (see 20260707230000_vector_chunks.sql). Without this,
                      // the insert below fails on every chunk with a dimension mismatch,
                      // silently swallowed by the non-fatal catch around this whole block.
                      outputDimensionality: 768,
                    }),
                  }
                );
                if (!embRes.ok) {
                  console.error(`Embedding failed for chunk ${globalIdx}:`, embRes.status);
                  failedIndexes.push(globalIdx);
                  return null;
                }
                const embData = await embRes.json();
                const values = embData?.embedding?.values;
                if (!values || values.length === 0) {
                  failedIndexes.push(globalIdx);
                  return null;
                }
                return {
                  document_id: documentId,
                  user_id: doc.user_id,
                  chunk_index: globalIdx,
                  content: chunk,
                  embedding: `[${values.join(",")}]`,
                };
              } catch (e) {
                console.error(`Embedding error chunk ${globalIdx}:`, e);
                failedIndexes.push(globalIdx);
                return null;
              }
            });

            const results = await Promise.all(embeddingPromises);
            results.forEach((r) => { if (r) allRows.push(r); });
          }

          if (allRows.length > 0) {
            const { error: chunkErr } = await supabase.from("document_chunks").insert(allRows);
            if (chunkErr) {
              statusError = `Échec de l'insertion des chunks : ${chunkErr.message}`;
              console.error("Chunk insert error:", chunkErr);
            } else {
              insertedChunks = allRows.length;
              console.log(`Inserted ${allRows.length} chunks with embeddings`);
            }
          } else if (failedIndexes.length > 0) {
            statusError = `Les ${failedIndexes.length} appel(s) d'embedding ont tous échoué`;
          }
        }
      } catch (chunkError) {
        // Non-fatal: log but don't fail the whole analysis
        statusError = chunkError instanceof Error ? chunkError.message : String(chunkError);
        console.error("Chunking/embedding error (non-fatal):", chunkError);
      }

      const chunkingStatus: "completed" | "partial" | "failed" =
        statusError && insertedChunks === 0 ? "failed" :
        insertedChunks > 0 && insertedChunks < expectedChunks ? "partial" :
        "completed";

      await supabase.from("documents").update({
        chunk_count: insertedChunks,
        chunking_status: chunkingStatus,
        chunking_error: statusError,
      }).eq("id", documentId);
    })();

    // Await both operations concurrently
    const [analysis] = await Promise.all([
      aiAnalysisPromise,
      embeddingsPromise
    ]);

    // Update document with analysis - store more text for better RAG
    await supabase.from("documents").update({
      content_text: textContent.slice(0, 50000),
      summary: analysis.summary || "",
      keywords: analysis.keywords || [],
      category: analysis.category || "autre",
      extracted_entities: analysis.entities || {},
      processing_status: "completed",
    }).eq("id", documentId);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("analyze-document error:", error);
    
    if (documentId) {
      try {
        const supabase = createServiceClient();
        await supabase.from("documents").update({
          processing_status: "failed",
          error_message: error instanceof Error ? error.message : "Unknown error",
        }).eq("id", documentId);
      } catch (updateError) {
        console.error("Failed to update processing status:", updateError);
      }
    }

    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
