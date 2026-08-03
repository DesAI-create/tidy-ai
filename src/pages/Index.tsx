import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";
import { UploadZone } from "@/components/UploadZone";
import { StatsCards } from "@/components/StatsCards";
import { DocumentCard } from "@/components/DocumentCard";
import { DocumentDetails } from "@/components/DocumentDetails";
import { useDocuments, type Document } from "@/hooks/useDocuments";

const Index = () => {
  const navigate = useNavigate();
  const { data: documents, isLoading } = useDocuments();
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);

  const recentDocs = documents?.slice(0, 5) ?? [];

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="gradient-bg">
        <div className="max-w-4xl mx-auto px-4 pt-16 pb-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex items-center justify-center gap-3 mb-6"
          >
            <div className="w-12 h-12 rounded-2xl bg-primary-foreground/20 backdrop-blur-sm flex items-center justify-center">
              <Sparkles className="text-primary-foreground" size={24} />
            </div>
            <h1 className="text-4xl md:text-5xl font-bold font-display text-primary-foreground">
              Tidy AI
            </h1>
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-primary-foreground/80 text-lg mb-10 max-w-lg mx-auto"
          >
            Gestion intelligente de vos documents avec recherche propulsée par l'IA
          </motion.p>
          <SearchBar onSearch={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)} autoFocus />
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 -mt-10 pb-24 space-y-8">
        <UploadZone />
        <StatsCards />

        {/* Recent Documents */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold font-display text-foreground">Documents récents</h2>
            <Link to="/documents">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground gap-1">
                Voir tout <ArrowRight size={14} />
              </Button>
            </Link>
          </div>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="glass-card rounded-2xl p-5 animate-pulse h-24" />
              ))}
            </div>
          ) : recentDocs.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-muted-foreground">
              <p>Aucun document pour le moment. Téléversez votre premier fichier !</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentDocs.map((doc, i) => (
                <DocumentCard key={doc.id} doc={doc} index={i} onViewDetails={setSelectedDoc} />
              ))}
            </div>
          )}
        </motion.div>
      </div>

      <DocumentDetails doc={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </div>
  );
};

export default Index;
