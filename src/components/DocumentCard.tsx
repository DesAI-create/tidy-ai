import { motion } from "framer-motion";
import { Download, Eye, Loader2, Sparkles } from "lucide-react";
import { Document } from "@/hooks/useDocuments";
import { getFileConfig, formatFileSize, formatDate, getCategoryColor } from "@/lib/file-utils";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CSV_MIME = "text/csv";
const ANALYZABLE_MIME_TYPES = [XLSX_MIME, CSV_MIME];

interface DocumentCardProps {
  doc: Document;
  index: number;
  onViewDetails: (doc: Document) => void;
  onAnalyze?: (doc: Document) => void;
  relevanceScore?: number;
}

const roundAction = "flex h-[34px] w-[34px] items-center justify-center rounded-full transition-transform hover:scale-105";

export function DocumentCard({ doc, index, onViewDetails, onAnalyze, relevanceScore }: DocumentCardProps) {
  const fileConfig = getFileConfig(doc.file_type);
  const FileIcon = fileConfig.icon;
  const score = relevanceScore !== undefined ? Math.round(relevanceScore) : undefined;
  const processing = doc.processing_status === "pending" || doc.processing_status === "processing";

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const { data } = supabase.storage.from("documents").getPublicUrl(doc.file_path);
    window.open(data.publicUrl, "_blank");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: Math.min(index, 8) * 0.06 }}
      whileHover={{ y: -2, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
      onClick={() => onViewDetails(doc)}
      className="surface-hover group relative flex cursor-pointer items-start gap-4 rounded-3xl px-5 py-[18px]"
    >
      <div className={cn("flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px]", fileConfig.tile)}>
        <FileIcon size={20} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-[7px]">
        <div className="flex min-w-0 items-center gap-2.5">
          <h3 className="truncate font-sans text-[15px] font-medium tracking-normal">{doc.original_filename}</h3>
          {doc.category && (
            <span className={cn("shrink-0 rounded-full px-[9px] py-[3px] text-[11.5px] font-medium", getCategoryColor(doc.category))}>
              {doc.category}
            </span>
          )}
          {processing && <Loader2 className="shrink-0 animate-spin text-olive" size={15} />}
        </div>

        {doc.summary ? (
          <p className="line-clamp-2 text-pretty text-[13.5px] leading-[1.5] text-sage">{doc.summary}</p>
        ) : (
          <p className="text-[13.5px] italic text-sage">Analyse en cours...</p>
        )}

        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
          {doc.keywords?.slice(0, 3).map((kw) => (
            <span key={kw} className="rounded-full bg-tint px-[9px] py-[3px] text-[11.5px] text-foreground/75">
              {kw}
            </span>
          ))}
          <span className="ml-auto flex gap-3 text-xs text-sage">
            <span>{formatDate(doc.upload_date)}</span>
            <span>{formatFileSize(doc.file_size)}</span>
          </span>
        </div>
      </div>

      {score !== undefined && (
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="font-display text-[22px] leading-none text-olive-dark">
            {score}
            <span className="text-sm"> %</span>
          </span>
          <div className="h-[5px] w-16 overflow-hidden rounded-full bg-[#EEF1E6] dark:bg-secondary">
            <div
              className="h-full rounded-full bg-gradient-to-r from-olive-light to-olive"
              style={{ width: `${Math.min(score, 100)}%` }}
            />
          </div>
          <span className="text-[10.5px] tracking-wide text-sage">pertinence</span>
        </div>
      )}

      <div className="absolute right-[18px] top-4 flex gap-1.5 rounded-full bg-card/90 p-1 opacity-0 shadow-[0_8px_20px_-10px_rgba(18,18,18,0.3)] transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        {onAnalyze && ANALYZABLE_MIME_TYPES.includes(doc.file_type) && (
          <button
            type="button"
            title="Analyser"
            className={cn(roundAction, "bg-olive-light text-[#333F0F]")}
            onClick={(e) => {
              e.stopPropagation();
              onAnalyze(doc);
            }}
          >
            <Sparkles size={15} />
          </button>
        )}
        <button
          type="button"
          title="Voir"
          className={cn(roundAction, "bg-tint text-foreground")}
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails(doc);
          }}
        >
          <Eye size={15} />
        </button>
        <button type="button" title="Télécharger" className={cn(roundAction, "bg-foreground text-background")} onClick={handleDownload}>
          <Download size={15} />
        </button>
      </div>
    </motion.div>
  );
}
