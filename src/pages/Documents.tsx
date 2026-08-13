import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Filter, X, AlertTriangle, Loader2 } from "lucide-react";
import { useDocuments, useVerifyAllChunking, type Document } from "@/hooks/useDocuments";
import { useCreateQuerySession } from "@/hooks/useExcelQuery";
import { DocumentCard } from "@/components/DocumentCard";
import { DocumentDetails } from "@/components/DocumentDetails";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { FILE_TYPE_CONFIG } from "@/lib/file-utils";

const CATEGORIES = [
  "juridique",
  "finance",
  "personnel",
  "technique",
  "administratif",
  "autre",
];

const FILE_TYPES = Object.entries(FILE_TYPE_CONFIG).map(([mime, config]) => ({
  value: mime,
  label: config.label,
}));

const Documents = () => {
  const navigate = useNavigate();
  const { data: documents, isLoading } = useDocuments();
  const createQuerySession = useCreateQuerySession();
  const verifyChunking = useVerifyAllChunking();
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);

  const chunkingProblems = useMemo(
    () => (documents ?? []).filter((d) => d.chunking_status !== "completed"),
    [documents]
  );

  const handleAnalyze = async (doc: Document) => {
    const session = await createQuerySession.mutateAsync(doc.id);
    navigate(`/query-excel/${session.id}`);
  };

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [fileTypeFilter, setFileTypeFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();

  const hasFilters =
    categoryFilter !== "all" ||
    fileTypeFilter !== "all" ||
    dateFrom !== undefined ||
    dateTo !== undefined;

  const clearFilters = () => {
    setCategoryFilter("all");
    setFileTypeFilter("all");
    setDateFrom(undefined);
    setDateTo(undefined);
  };

  const filtered = useMemo(() => {
    if (!documents) return [];
    return documents.filter((doc) => {
      if (categoryFilter !== "all" && doc.category?.toLowerCase() !== categoryFilter)
        return false;
      if (fileTypeFilter !== "all" && doc.file_type !== fileTypeFilter) return false;
      if (dateFrom && new Date(doc.upload_date) < dateFrom) return false;
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        if (new Date(doc.upload_date) > end) return false;
      }
      return true;
    });
  }, [documents, categoryFilter, fileTypeFilter, dateFrom, dateTo]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="gradient-bg">
        <div className="max-w-5xl mx-auto px-4 pt-8 pb-16">
          <Link to="/">
            <Button variant="ghost" className="text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10 mb-4">
              <ArrowLeft size={18} />
              Retour
            </Button>
          </Link>
          <h1 className="text-3xl font-bold font-display text-primary-foreground">
            Tous les documents
          </h1>
          <p className="text-primary-foreground/70 mt-1">
            {documents?.length ?? 0} document{(documents?.length ?? 0) > 1 ? "s" : ""} indexé{(documents?.length ?? 0) > 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Filters + List */}
      <div className="max-w-5xl mx-auto px-4 -mt-8 pb-16 space-y-6">
        {/* Chunking health banner */}
        {!isLoading && chunkingProblems.length > 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3">
            <AlertTriangle size={18} className="text-warning shrink-0" />
            <p className="text-sm text-warning-foreground flex-1">
              {chunkingProblems.length} document{chunkingProblems.length > 1 ? "s" : ""} avec un problème d'indexation
              (recherche sémantique/lexicale incomplète pour {chunkingProblems.length > 1 ? "ces documents" : "ce document"}).
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => verifyChunking.mutate(chunkingProblems)}
              disabled={verifyChunking.isPending}
            >
              {verifyChunking.isPending ? (
                <Loader2 size={14} className="mr-1.5 animate-spin" />
              ) : null}
              Vérifier tous les documents
            </Button>
          </div>
        )}

        {/* Filters bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-4"
        >
          <div className="flex items-center gap-2 mb-3">
            <Filter size={16} className="text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">Filtres</span>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="ml-auto text-xs h-7">
                <X size={14} />
                Réinitialiser
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {/* Category */}
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[180px] bg-background">
                <SelectValue placeholder="Catégorie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les catégories</SelectItem>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c} className="capitalize">
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* File type */}
            <Select value={fileTypeFilter} onValueChange={setFileTypeFilter}>
              <SelectTrigger className="w-[180px] bg-background">
                <SelectValue placeholder="Type de fichier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les types</SelectItem>
                {FILE_TYPES.map((ft) => (
                  <SelectItem key={ft.value} value={ft.value}>
                    {ft.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Date from */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-[160px] justify-start text-left font-normal bg-background">
                  {dateFrom ? format(dateFrom, "dd MMM yyyy", { locale: fr }) : "Date début"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} locale={fr} />
              </PopoverContent>
            </Popover>

            {/* Date to */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-[160px] justify-start text-left font-normal bg-background">
                  {dateTo ? format(dateTo, "dd MMM yyyy", { locale: fr }) : "Date fin"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={dateTo} onSelect={setDateTo} locale={fr} />
              </PopoverContent>
            </Popover>
          </div>

          {/* Active filter badges */}
          {hasFilters && (
            <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-border/50">
              {categoryFilter !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  {categoryFilter}
                  <X size={12} className="cursor-pointer" onClick={() => setCategoryFilter("all")} />
                </Badge>
              )}
              {fileTypeFilter !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  {FILE_TYPE_CONFIG[fileTypeFilter]?.label ?? fileTypeFilter}
                  <X size={12} className="cursor-pointer" onClick={() => setFileTypeFilter("all")} />
                </Badge>
              )}
              {dateFrom && (
                <Badge variant="secondary" className="gap-1">
                  Depuis {format(dateFrom, "dd/MM/yyyy")}
                  <X size={12} className="cursor-pointer" onClick={() => setDateFrom(undefined)} />
                </Badge>
              )}
              {dateTo && (
                <Badge variant="secondary" className="gap-1">
                  Jusqu'au {format(dateTo, "dd/MM/yyyy")}
                  <X size={12} className="cursor-pointer" onClick={() => setDateTo(undefined)} />
                </Badge>
              )}
            </div>
          )}
        </motion.div>

        {/* Document list */}
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="glass-card rounded-2xl p-5 animate-pulse h-24" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center text-muted-foreground">
            {hasFilters
              ? "Aucun document ne correspond aux filtres sélectionnés."
              : "Aucun document pour le moment."}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((doc, i) => (
              <DocumentCard key={doc.id} doc={doc} index={i} onViewDetails={setSelectedDoc} onAnalyze={handleAnalyze} />
            ))}
          </div>
        )}
      </div>

      <DocumentDetails doc={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </div>
  );
};

export default Documents;
