// Outil de comparaison empirique : recherche semantique seule / lexicale
// seule / hybride (RRF et somme ponderee), sur le corpus reel (table
// document_chunks). Autonome, non deploye, ne touche pas a l'application.
//
// Reutilise les secrets deja presents dans supabase/functions/.env.local
// (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY) — a exporter dans
// le shell avant execution, plus EVAL_USER_ID (le user_id dont on interroge
// les documents/chunks ; le service_role bypass RLS mais les RPC filtrent
// quand meme explicitement par p_user_id, comme en production).
//
// Usage :
//   deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts search "<requête>" [--mode semantic|lexical|hybrid_rrf|hybrid_weighted] [--top 10] [--alpha 0.5]
//   deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts annotate [--top 10]
//   deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts evaluate [--k 3,5,10] [--alpha 0.5]

import { parse } from "https://deno.land/std@0.168.0/flags/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  vectorChunkSearch,
  lexicalChunkSearch,
  aggregateChunksByDoc,
  rankedDocIds,
  reciprocalRankFusion,
  weightedFuse,
} from "../supabase/functions/_shared/retrieval.ts";
import { precisionAtK, recallAtK, reciprocalRank, ndcgAtK } from "./metrics.ts";

interface CliArgs { _: (string | number)[]; [key: string]: unknown }
interface EvalQuery { id: string; text: string }
interface DocInfo { id: string; original_filename: string; category: string; summary: string }
type Judgments = Record<string, Record<string, 0 | 1>>;
type Mode = "semantic" | "lexical" | "hybrid_rrf" | "hybrid_weighted";
const MODES: Mode[] = ["semantic", "lexical", "hybrid_rrf", "hybrid_weighted"];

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
const GEMINI_API_KEY = requireEnv("GEMINI_API_KEY");
const EVAL_USER_ID = requireEnv("EVAL_USER_ID");

const client = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

const dataPath = (name: string) => new URL(`./data/${name}`, import.meta.url);

async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await Deno.readTextFile(dataPath(name))) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(name: string, value: unknown): Promise<void> {
  await Deno.writeTextFile(dataPath(name), JSON.stringify(value, null, 2) + "\n");
}

async function computeRankings(query: string, alpha: number): Promise<Record<Mode, string[]>> {
  const [vectorChunks, lexicalChunks] = await Promise.all([
    vectorChunkSearch(client, GEMINI_API_KEY, query, EVAL_USER_ID),
    lexicalChunkSearch(client, query, EVAL_USER_ID),
  ]);
  const semByDoc = aggregateChunksByDoc(vectorChunks);
  const lexByDoc = aggregateChunksByDoc(lexicalChunks);
  const semanticRanking = rankedDocIds(semByDoc);
  const lexicalRanking = rankedDocIds(lexByDoc);

  const rrf = reciprocalRankFusion([semanticRanking, lexicalRanking].filter((r) => r.length > 0));
  const hybridRrfRanking = [...rrf.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

  const weighted = weightedFuse(semByDoc, lexByDoc, alpha);
  const hybridWeightedRanking = [...weighted.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

  return {
    semantic: semanticRanking,
    lexical: lexicalRanking,
    hybrid_rrf: hybridRrfRanking,
    hybrid_weighted: hybridWeightedRanking,
  };
}

async function fetchDocInfo(ids: string[]): Promise<Record<string, DocInfo>> {
  if (ids.length === 0) return {};
  const { data, error } = await client
    .from("documents")
    .select("id, original_filename, category, summary")
    .in("id", ids);
  if (error) { console.error("fetchDocInfo error:", error); return {}; }
  const out: Record<string, DocInfo> = {};
  for (const d of (data ?? []) as DocInfo[]) out[d.id] = d;
  return out;
}

// ── search ──────────────────────────────────────────────────────────────
async function cmdSearch(args: CliArgs): Promise<void> {
  const query = args._[1] ? String(args._[1]) : "";
  const mode = (String(args.mode ?? "hybrid_rrf")) as Mode;
  const top = Number(args.top ?? 10);
  const alpha = Number(args.alpha ?? 0.5);

  if (!query || !MODES.includes(mode)) {
    console.error('Usage: search-eval search "<requête>" [--mode semantic|lexical|hybrid_rrf|hybrid_weighted] [--top 10] [--alpha 0.5]');
    Deno.exit(1);
  }

  const rankings = await computeRankings(query, alpha);
  const ranking = rankings[mode].slice(0, top);
  const infos = await fetchDocInfo(ranking);

  console.log(`\nMode : ${mode}  —  requête : "${query}"\n`);
  if (ranking.length === 0) {
    console.log("(aucun résultat)");
    return;
  }
  ranking.forEach((id, i) => {
    const info = infos[id];
    console.log(`${i + 1}. [${info?.category ?? "?"}] ${info?.original_filename ?? id}`);
  });
}

// ── annotate (pooling) ─────────────────────────────────────────────────
async function cmdAnnotate(args: CliArgs): Promise<void> {
  const top = Number(args.top ?? 10);
  const queries = await readJson<EvalQuery[]>("queries.json", []);
  const judgments = await readJson<Judgments>("judgments.json", {});

  if (queries.length === 0) {
    console.error("search-eval/data/queries.json est vide. Ajoutez des requêtes ({id, text}) avant d'annoter.");
    Deno.exit(1);
  }

  for (const { id: queryId, text } of queries) {
    const rankings = await computeRankings(text, 0.5);
    const pool = [...new Set(MODES.flatMap((m) => rankings[m].slice(0, top)))];
    const already = judgments[queryId] ?? {};
    const toJudge = pool.filter((docId) => !(docId in already));

    if (toJudge.length === 0) {
      console.log(`✓ "${text}" — déjà entièrement annotée (${pool.length} document(s) poolés).`);
      continue;
    }

    const infos = await fetchDocInfo(toJudge);
    console.log(`\n=== Requête : "${text}"  (${toJudge.length} document(s) à juger, pool de ${pool.length}) ===`);
    judgments[queryId] = already;

    for (const docId of toJudge) {
      const info = infos[docId];
      console.log(`\n[${info?.category ?? "?"}] ${info?.original_filename ?? docId}`);
      console.log(`Résumé : ${info?.summary || "(indisponible)"}`);
      const raw = (prompt("Pertinent pour cette requête ? [y/n, s=skip, q=quitter] :") ?? "").trim().toLowerCase();

      if (raw === "q") {
        await writeJson("judgments.json", judgments);
        console.log("Annotation interrompue — progrès sauvegardé, relancez `annotate` pour reprendre.");
        return;
      }
      if (raw === "" || raw === "s") continue;

      judgments[queryId][docId] = raw === "y" ? 1 : 0;
      await writeJson("judgments.json", judgments); // sauvegarde incrementale (reprise possible)
    }
  }

  console.log("\nAnnotation terminée pour toutes les requêtes.");
}

// ── evaluate ────────────────────────────────────────────────────────────
async function cmdEvaluate(args: CliArgs): Promise<void> {
  const kValues = String(args.k ?? "3,5,10").split(",").map(Number);
  const alpha = Number(args.alpha ?? 0.5);
  const queries = await readJson<EvalQuery[]>("queries.json", []);
  const judgments = await readJson<Judgments | null>("judgments.json", null);

  if (!judgments) {
    console.error("Aucun search-eval/data/judgments.json trouvé — lancez d'abord `annotate`.");
    Deno.exit(1);
  }

  type ModeStats = { precision: Record<number, number[]>; recall: Record<number, number[]>; ndcg: Record<number, number[]>; rr: number[] };
  const emptyKMap = (): Record<number, number[]> => Object.fromEntries(kValues.map((k) => [k, [] as number[]]));
  const cumul = {} as Record<Mode, ModeStats>;
  for (const m of MODES) cumul[m] = { precision: emptyKMap(), recall: emptyKMap(), ndcg: emptyKMap(), rr: [] };

  const csvRows: string[] = ["query,mode,k,precision,recall,ndcg,rr"];
  let evaluated = 0;

  for (const { id: queryId, text } of queries) {
    const qJudg = judgments[queryId];
    const relevant = new Set(Object.entries(qJudg ?? {}).filter(([, v]) => v === 1).map(([docId]) => docId));
    if (relevant.size === 0) {
      console.warn(`(!) "${text}" ignorée : aucun document jugé pertinent (annotée ou pas encore).`);
      continue;
    }
    evaluated++;

    const rankings = await computeRankings(text, alpha);
    for (const mode of MODES) {
      const ranking = rankings[mode];
      const rr = reciprocalRank(ranking, relevant);
      cumul[mode].rr.push(rr);
      for (const k of kValues) {
        const p = precisionAtK(ranking, relevant, k);
        const r = recallAtK(ranking, relevant, k);
        const n = ndcgAtK(ranking, relevant, k);
        cumul[mode].precision[k].push(p);
        cumul[mode].recall[k].push(r);
        cumul[mode].ndcg[k].push(n);
        csvRows.push(`"${text.replace(/"/g, '""')}",${mode},${k},${p.toFixed(4)},${r.toFixed(4)},${n.toFixed(4)},${rr.toFixed(4)}`);
      }
    }
  }

  if (evaluated === 0) {
    console.error("Aucune requête évaluable (jugements manquants ou vides) — lancez `annotate` d'abord.");
    Deno.exit(1);
  }

  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

  console.log(`\n## Résultats sur ${evaluated} requête(s) annotée(s) (alpha=${alpha} pour hybrid_weighted)\n`);
  console.log(`| Mode | MRR | ${kValues.map((k) => `P@${k}`).join(" | ")} | ${kValues.map((k) => `R@${k}`).join(" | ")} | ${kValues.map((k) => `nDCG@${k}`).join(" | ")} |`);
  console.log(`|---|---|${kValues.map(() => "---").join("|")}|${kValues.map(() => "---").join("|")}|${kValues.map(() => "---").join("|")}|`);
  for (const mode of MODES) {
    const mrr = avg(cumul[mode].rr).toFixed(3);
    const ps = kValues.map((k) => avg(cumul[mode].precision[k]).toFixed(3)).join(" | ");
    const rs = kValues.map((k) => avg(cumul[mode].recall[k]).toFixed(3)).join(" | ");
    const ns = kValues.map((k) => avg(cumul[mode].ndcg[k]).toFixed(3)).join(" | ");
    console.log(`| ${mode} | ${mrr} | ${ps} | ${rs} | ${ns} |`);
  }

  await Deno.writeTextFile(dataPath("eval-results.csv"), csvRows.join("\n") + "\n");
  console.log("\nDétail par requête écrit dans search-eval/data/eval-results.csv");
}

// ── dispatch ────────────────────────────────────────────────────────────
const args = parse(Deno.args) as CliArgs;
const command = args._[0] ? String(args._[0]) : "";

switch (command) {
  case "search":
    await cmdSearch(args);
    break;
  case "annotate":
    await cmdAnnotate(args);
    break;
  case "evaluate":
    await cmdEvaluate(args);
    break;
  default:
    console.log(`Usage :
  deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts search "<requête>" [--mode semantic|lexical|hybrid_rrf|hybrid_weighted] [--top 10] [--alpha 0.5]
  deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts annotate [--top 10]
  deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts evaluate [--k 3,5,10] [--alpha 0.5]`);
    if (command) Deno.exit(1);
}
