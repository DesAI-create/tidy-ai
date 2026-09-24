import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Bot, Search, SearchX } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import { DocumentCard } from "@/components/DocumentCard";
import { DocumentDetails } from "@/components/DocumentDetails";
import { EmptyState, Page } from "@/components/layout/Page";
import { useSearchDocuments, type Document } from "@/hooks/useDocuments";

export default function SearchResults() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const query = params.get("q") || "";
  const { data, isLoading } = useSearchDocuments(query);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);

  const results = data?.results ?? [];
  const answer = data?.answer ?? null;
  const sources = data?.sources ?? [];

  return (
    <Page wide className="max-w-[1000px]">
      {/* key : la barre se réinitialise quand la requête change (retour arrière, lien direct) */}
      <SearchBar
        key={query}
        size="compact"
        defaultValue={query}
        onSearch={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)}
      />

      {isLoading ? (
        <section className="flex flex-col gap-4 rounded-[28px] bg-card bg-gradient-to-br from-sky/35 to-transparent px-[30px] py-7 shadow-[0_30px_60px_-34px_rgba(51,63,15,0.3)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 animate-spin items-center justify-center rounded-full bg-[conic-gradient(#BDBF6B,#A9CFE0,rgba(169,207,224,0))]">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-card text-olive">
                <Search size={15} />
              </div>
            </div>
            <div className="font-display text-[22px]">Recherche en cours…</div>
          </div>
          <div className="skeleton-shimmer h-3 w-[92%] rounded-lg" />
          <div className="h-3 w-[78%] rounded-lg bg-tint" />
          <div className="h-3 w-[55%] rounded-lg bg-tint" />
        </section>
      ) : results.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <EmptyState
            icon={SearchX}
            title="Aucun résultat trouvé"
            description="Essayez avec d'autres mots-clés"
            className="p-[72px]"
          />
        </motion.div>
      ) : (
        <>
          {answer && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-4 rounded-[28px] bg-card bg-[radial-gradient(80%_140%_at_0%_0%,hsl(var(--sky)/0.45),transparent_60%),radial-gradient(60%_120%_at_100%_100%,hsl(var(--olive-light)/0.3),transparent_60%)] px-[30px] py-7 shadow-[0_30px_60px_-34px_rgba(51,63,15,0.35)]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-olive-light dark:bg-olive-light dark:text-[#121212]">
                  <Bot size={18} />
                </div>
                <div className="font-display text-2xl">
                  Réponse de <em>Tidy AI</em>
                </div>
              </div>
              <p className="max-w-[820px] whitespace-pre-line text-pretty text-[15px] leading-[1.7]">{answer}</p>
              {sources.length > 0 && (
                <>
                  <div className="h-px bg-border" />
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="mr-1 text-[12.5px] text-sage">
                      Sources croisées ({sources.length} document{sources.length > 1 ? "s" : ""})
                    </span>
                    {sources.map((s) => {
                      const doc = results.find((r) => r.id === s.id);
                      return (
                        <button
                          key={s.id}
                          onClick={() => doc && setSelectedDoc(doc)}
                          className="inline-flex h-8 items-center gap-2 rounded-full bg-card/85 pl-[5px] pr-[13px] text-[12.5px] shadow-[0_4px_12px_-8px_rgba(18,18,18,0.3)] transition-transform hover:scale-[1.02]"
                        >
                          <span className="flex h-[22px] items-center rounded-full bg-foreground px-[7px] text-[11px] font-semibold text-olive-light dark:bg-olive-light dark:text-[#121212]">
                            Doc {s.index}
                          </span>
                          {s.filename}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </motion.section>
          )}

          <div className="flex items-baseline justify-between">
            <h2 className="text-[26px]">
              {results.length} résultat{results.length > 1 ? "s" : ""} pour « <em>{query}</em> »
            </h2>
            <span className="hidden text-[13px] text-sage sm:block">Trié par pertinence</span>
          </div>
          <div className="flex flex-col gap-3">
            {results.map((doc, i) => (
              <DocumentCard
                key={doc.id}
                doc={doc}
                index={i}
                onViewDetails={setSelectedDoc}
                relevanceScore={doc.relevance_score}
              />
            ))}
          </div>
        </>
      )}

      <DocumentDetails doc={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </Page>
  );
}
