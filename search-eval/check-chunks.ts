// Diagnostic rapide : verifie que chaque document a reellement des chunks
// avant de lancer des tests search-eval dessus. A executer apres tout ajout
// de document a la bibliotheque, ou avant une session `annotate`/`evaluate`.
//
// Contexte : le chunking peut echouer silencieusement (limite de debit
// Gemini sur des appels d'embedding en rafale, notamment quand plusieurs
// documents sont analyses a la suite) - voir chunking_status/chunk_count/
// chunking_error sur `documents` (20260812000000_chunking_status.sql) et
// leur mise a jour dans analyze-document/index.ts. Ce script lit ces
// colonnes ; avec --fix, il relance analyze-document pour chaque document
// pas "completed", en espacant les appels pour eviter de reproduire la
// meme rafale qui cause la panne.
//
// Usage :
//   deno run --allow-net --allow-env search-eval/check-chunks.ts
//   deno run --allow-net --allow-env search-eval/check-chunks.ts --fix

import { parse } from "https://deno.land/std@0.168.0/flags/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function requireEnv(name: string): string {
  const v = Deno.env.get(name);
  if (!v) {
    console.error(`Variable d'environnement manquante : ${name}`);
    Deno.exit(1);
  }
  return v;
}

const SUPABASE_URL = requireEnv("SUPABASE_URL");
const SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const client = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

interface DocRow {
  id: string;
  original_filename: string;
  chunking_status: "pending" | "completed" | "partial" | "failed";
  chunk_count: number;
  chunking_error: string | null;
}

async function fetchDocs(): Promise<DocRow[]> {
  const { data, error } = await client
    .from("documents")
    .select("id, original_filename, chunking_status, chunk_count, chunking_error")
    .order("original_filename");
  if (error) {
    console.error("Erreur de lecture:", error);
    Deno.exit(1);
  }
  return (data ?? []) as DocRow[];
}

async function refetchOne(id: string): Promise<DocRow | null> {
  const { data } = await client
    .from("documents")
    .select("id, original_filename, chunking_status, chunk_count, chunking_error")
    .eq("id", id)
    .maybeSingle();
  return (data as DocRow | null) ?? null;
}

function printReport(docs: DocRow[]): DocRow[] {
  const problems = docs.filter((d) => d.chunking_status !== "completed");
  console.log(`\n${docs.length} document(s), ${problems.length} avec un souci de chunking :\n`);
  for (const d of docs) {
    const marker = d.chunking_status === "completed" ? "OK  " : "!!  ";
    console.log(`${marker}[${d.chunking_status}] ${d.original_filename} — ${d.chunk_count} chunk(s)${d.chunking_error ? ` — ${d.chunking_error}` : ""}`);
  }
  return problems;
}

const args = parse(Deno.args) as { fix?: boolean };

const docs = await fetchDocs();
const problems = printReport(docs);

if (problems.length === 0) {
  console.log("\nTous les documents ont des chunks sains — prêt pour search-eval.");
  Deno.exit(0);
}

if (!args.fix) {
  console.log(`\n${problems.length} document(s) à corriger avant de lancer annotate/evaluate dessus.`);
  console.log("Relance avec --fix pour retenter automatiquement (un document à la fois, avec pause entre chaque).");
  Deno.exit(1);
}

console.log(`\nRetentative pour ${problems.length} document(s), un par un...\n`);
for (const doc of problems) {
  console.log(`→ ${doc.original_filename}`);
  const res = await fetch(`${SUPABASE_URL}/functions/v1/analyze-document`, {
    method: "POST",
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ documentId: doc.id }),
  });
  if (!res.ok) {
    console.log(`  échec de l'appel analyze-document (${res.status})`);
    continue;
  }
  const updated = await refetchOne(doc.id);
  console.log(`  → ${updated?.chunking_status ?? "?"} (${updated?.chunk_count ?? 0} chunk(s))`);
  // Pause entre documents pour ne pas reproduire la rafale d'appels
  // d'embedding qui a cause l'echec initial (voir commentaire en tete de fichier).
  await new Promise((r) => setTimeout(r, 15000));
}

console.log("\n--- Nouvel état ---");
printReport(await fetchDocs());
