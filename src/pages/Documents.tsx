import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Calendar as CalendarIcon, FilterX, RefreshCw, RotateCcw, TriangleAlert, Upload, X } from "lucide-react";
import { useDocuments, useVerifyAllChunking, type Document } from "@/hooks/useDocuments";
import { useCreateQuerySession } from "@/hooks/useExcelQuery";
import { DocumentCard } from "@/components/DocumentCard";
import { DocumentDetails } from "@/components/DocumentDetails";
import { DocumentSkeletons, EmptyState, Page, PageHeader } from "@/components/layout/Page";
import { Button } from "@/components/ui/button";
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

  const total = documents?.length ?? 0;
  const subtitle = hasFilters
    ? `${filtered.length} document${filtered.length > 1 ? "s" : ""} sur ${total}`
    : `${total} document${total > 1 ? "s" : ""} indexé${total > 1 ? "s" : ""}`;

  const chip = "inline-flex h-7 items-center gap-1.5 rounded-full bg-foreground pl-3 pr-1.5 text-[12.5px] text-background dark:bg-olive-light dark:text-[#121212]";
  const chipX = "flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white/20";
  const dateBtn = "h-11 flex-1 min-w-[150px] justify-start gap-2 rounded-2xl bg-secondary px-3.5 text-[13.5px] font-normal text-sage shadow-none hover:bg-secondary/70";

  return (
    <Page wide>
      <PageHeader
        title={<>Tous les <em>documents</em></>}
        subtitle={subtitle}
        actions={
          <Button asChild size="default" className="h-[46px] px-[22px]">
            <Link to="/">
              <Upload size={16} /> Téléverser
            </Link>
          </Button>
        }
      />

      {!isLoading && chunkingProblems.length > 0 && (
        <div className="flex flex-wrap items-center gap-3.5 rounded-[22px] bg-gradient-to-r from-warning/20 to-warning/[0.08] py-3.5 pl-[18px] pr-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warning/25 text-[#7A5410]">
            <TriangleAlert size={17} />
          </div>
          <p className="min-w-[220px] flex-1 text-sm leading-[1.45] text-[#4E3A0E] dark:text-warning">
            <strong className="font-semibold">
              {chunkingProblems.length} document{chunkingProblems.length > 1 ? "s" : ""} avec un problème d'indexation
            </strong>{" "}
            (recherche sémantique/lexicale incomplète pour {chunkingProblems.length > 1 ? "ces documents" : "ce document"}).
          </p>
          <Button
            variant="outline"
            onClick={() => verifyChunking.mutate(chunkingProblems)}
            disabled={verifyChunking.isPending}
            className="h-10 text-[13.5px]"
          >
            <RefreshCw size={14} className={verifyChunking.isPending ? "animate-spin" : undefined} />
            Vérifier tous les documents
          </Button>
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-glass flex flex-col gap-3 rounded-[26px] p-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-11 min-w-[150px] flex-1 rounded-2xl">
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

          <Select value={fileTypeFilter} onValueChange={setFileTypeFilter}>
            <SelectTrigger className="h-11 min-w-[150px] flex-1 rounded-2xl">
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

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" className={dateBtn}>
                <CalendarIcon size={15} />
                {dateFrom ? format(dateFrom, "dd MMM yyyy", { locale: fr }) : "Date début"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-2" align="start">
              <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} locale={fr} />
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" className={dateBtn}>
                <CalendarIcon size={15} />
                {dateTo ? format(dateTo, "dd MMM yyyy", { locale: fr }) : "Date fin"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-2" align="start">
              <Calendar mode="single" selected={dateTo} onSelect={setDateTo} locale={fr} />
            </PopoverContent>
          </Popover>

          {hasFilters && (
            <Button variant="ghost" onClick={clearFilters} className="h-11 text-[13.5px] text-sage">
              <RotateCcw size={14} /> Réinitialiser
            </Button>
          )}
        </div>

        {hasFilters && (
          <div className="flex flex-wrap items-center gap-2 px-1.5 pb-1">
            <span className="text-[12.5px] text-sage">Filtres actifs</span>
            {categoryFilter !== "all" && (
              <span className={chip}>
                {categoryFilter}
                <button type="button" aria-label="Retirer" className={chipX} onClick={() => setCategoryFilter("all")}>
                  <X size={11} />
                </button>
              </span>
            )}
            {fileTypeFilter !== "all" && (
              <span className={chip}>
                {FILE_TYPE_CONFIG[fileTypeFilter]?.label ?? fileTypeFilter}
                <button type="button" aria-label="Retirer" className={chipX} onClick={() => setFileTypeFilter("all")}>
                  <X size={11} />
                </button>
              </span>
            )}
            {dateFrom && (
              <span className={chip}>
                Depuis {format(dateFrom, "dd/MM/yyyy")}
                <button type="button" aria-label="Retirer" className={chipX} onClick={() => setDateFrom(undefined)}>
                  <X size={11} />
                </button>
              </span>
            )}
            {dateTo && (
              <span className={chip}>
                Jusqu'au {format(dateTo, "dd/MM/yyyy")}
                <button type="button" aria-label="Retirer" className={chipX} onClick={() => setDateTo(undefined)}>
                  <X size={11} />
                </button>
              </span>
            )}
          </div>
        )}
      </motion.div>

      {isLoading ? (
        <DocumentSkeletons count={5} />
      ) : filtered.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={FilterX}
            title="Aucun document ne correspond aux filtres sélectionnés."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                <RotateCcw size={14} /> Réinitialiser les filtres
              </Button>
            }
          />
        ) : (
          <EmptyState icon={FilterX} title="Aucun document pour le moment." />
        )
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((doc, i) => (
            <DocumentCard key={doc.id} doc={doc} index={i} onViewDetails={setSelectedDoc} onAnalyze={handleAnalyze} />
          ))}
        </div>
      )}

      <DocumentDetails doc={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </Page>
  );
};

export default Documents;
