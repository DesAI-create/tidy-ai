import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { FolderOpen, Sparkles } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import { UploadZone } from "@/components/UploadZone";
import { StatsCards } from "@/components/StatsCards";
import { DocumentCard } from "@/components/DocumentCard";
import { DocumentDetails } from "@/components/DocumentDetails";
import { DocumentSkeletons, EmptyState, Page } from "@/components/layout/Page";
import { useDocuments, type Document } from "@/hooks/useDocuments";

const Index = () => {
  const navigate = useNavigate();
  const { data: documents, isLoading } = useDocuments();
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);

  const recentDocs = documents?.slice(0, 5) ?? [];

  return (
    <Page wide>
      <motion.section
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="aurora relative flex flex-col gap-3.5 overflow-hidden rounded-[32px] px-6 pb-9 pt-10 md:px-14 md:pb-11 md:pt-14"
      >
        <span className="inline-flex h-[30px] items-center gap-[7px] self-start whitespace-nowrap rounded-full bg-white/60 px-[13px] text-[12.5px] font-medium text-olive-dark dark:bg-white/10 dark:text-olive-light">
          <Sparkles size={14} />
          Recherche hybride · sémantique + lexicale
        </span>
        <h1 className="mt-1.5 max-w-[760px] text-[44px] leading-[1.02] tracking-[-0.025em] md:text-[62px]">
          Retrouvez l'<em className="text-olive-dark dark:text-olive-light">information</em>, pas le fichier
        </h1>
        <p className="max-w-[560px] text-[17px] leading-normal text-foreground/70">
          Gestion intelligente de vos documents avec recherche propulsée par l'IA
        </p>
        <div className="mt-[18px]">
          <SearchBar onSearch={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)} autoFocus />
        </div>
      </motion.section>

      <UploadZone />
      <StatsCards />

      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="flex flex-col gap-3.5"
      >
        <div className="flex items-baseline justify-between">
          <h2 className="text-[30px]">Documents récents</h2>
          <Link to="/documents" className="text-sm font-medium text-olive hover:text-olive-dark">
            Voir tout →
          </Link>
        </div>
        {isLoading ? (
          <DocumentSkeletons count={3} />
        ) : recentDocs.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="Aucun document pour le moment."
            description="Téléversez votre premier fichier !"
          />
        ) : (
          <div className="flex flex-col gap-3">
            {recentDocs.map((doc, i) => (
              <DocumentCard key={doc.id} doc={doc} index={i} onViewDetails={setSelectedDoc} />
            ))}
          </div>
        )}
      </motion.section>

      <DocumentDetails doc={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </Page>
  );
};

export default Index;
