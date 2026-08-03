import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, SearchX, Loader2, Bot } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import { DocumentCard } from "@/components/DocumentCard";
import { DocumentDetails } from "@/components/DocumentDetails";
import { useSearchDocuments, type Document } from "@/hooks/useDocuments";
import { Button } from "@/components/ui/button";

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
    <div className="min-h-screen bg-background pb-24">
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft size={20} />
          </Button>
          <h1 className="text-2xl font-bold font-display gradient-text">Tidy AI</h1>
        </div>

        <SearchBar
          defaultValue={query}
          onSearch={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)}
        />

        {isLoading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-muted-foreground">
            <Loader2 className="animate-spin" size={24} />
            <span>Recherche en cours...</span>
          </div>
        ) : results.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16"
          >
            <SearchX className="mx-auto text-muted-foreground mb-4" size={48} />
            <p className="text-lg font-medium text-foreground">Aucun résultat trouvé</p>
            <p className="text-muted-foreground">Essayez avec d'autres mots-clés</p>
          </motion.div>
        ) : (
          <>
            {/* AI Answer */}
            {answer && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card rounded-2xl p-5 border border-primary/20"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Bot className="text-primary" size={18} />
                  </div>
                  <span className="text-sm font-semibold text-foreground">Réponse de Tidy AI</span>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
                  {answer}
                </p>
                {sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-border/50">
                    <p className="text-xs font-medium text-muted-foreground mb-2">
                      Sources croisées ({sources.length} document{sources.length > 1 ? "s" : ""})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {sources.map((s) => {
                        const doc = results.find((r) => r.id === s.id);
                        return (
                          <button
                            key={s.id}
                            onClick={() => doc && setSelectedDoc(doc)}
                            className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                          >
                            [Doc {s.index}] {s.filename}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            <p className="text-sm text-muted-foreground">
              {results.length} résultat{results.length > 1 ? "s" : ""} pour « {query} »
            </p>
            <div className="space-y-3">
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
      </div>

      <DocumentDetails doc={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </div>
  );
}
