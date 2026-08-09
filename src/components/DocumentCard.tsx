import { motion } from "framer-motion";
import { Download, Eye, Loader2, Table2 } from "lucide-react";
import { Document } from "@/hooks/useDocuments";
import { getFileConfig, formatFileSize, formatDate, getCategoryColor } from "@/lib/file-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

export function DocumentCard({ doc, index, onViewDetails, onAnalyze, relevanceScore }: DocumentCardProps) {
  const fileConfig = getFileConfig(doc.file_type);
  const FileIcon = fileConfig.icon;

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const { data } = supabase.storage.from("documents").getPublicUrl(doc.file_path);
    window.open(data.publicUrl, "_blank");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.05 }}
      onClick={() => onViewDetails(doc)}
      className="glass-card-hover rounded-2xl p-5 cursor-pointer group"
    >
      <div className="flex items-start gap-4">
        <div className={`w-11 h-11 rounded-xl bg-secondary flex items-center justify-center shrink-0 ${fileConfig.color}`}>
          <FileIcon size={22} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-foreground truncate">{doc.original_filename}</h3>
            {doc.processing_status === "pending" || doc.processing_status === "processing" ? (
              <Loader2 className="text-primary animate-spin shrink-0" size={16} />
            ) : null}
          </div>
          {doc.summary ? (
            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{doc.summary}</p>
          ) : (
            <p className="text-sm text-muted-foreground italic mb-2">Analyse en cours...</p>
          )}
          <div className="flex items-center gap-2 flex-wrap">
            {doc.category && (
              <Badge variant="secondary" className={getCategoryColor(doc.category)}>
                {doc.category}
              </Badge>
            )}
            {doc.keywords?.slice(0, 3).map((kw) => (
              <Badge key={kw} variant="outline" className="text-xs">
                {kw}
              </Badge>
            ))}
            {relevanceScore !== undefined && (
              <Badge className="gradient-bg text-primary-foreground border-0">
                {Math.round(relevanceScore)}%
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <span className="text-xs text-muted-foreground">{formatDate(doc.upload_date)}</span>
          <span className="text-xs text-muted-foreground">{formatFileSize(doc.file_size)}</span>
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {onAnalyze && ANALYZABLE_MIME_TYPES.includes(doc.file_type) && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title="Analyser"
                onClick={(e) => { e.stopPropagation(); onAnalyze(doc); }}
              >
                <Table2 size={14} />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onViewDetails(doc)}>
              <Eye size={14} />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleDownload}>
              <Download size={14} />
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
