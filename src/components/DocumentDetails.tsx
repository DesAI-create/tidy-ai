import { X, Download, Trash2, Calendar, User, DollarSign, Tag, FileText, Loader2, Link2, Plus, Table2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Document, useDeleteDocument, useDocuments } from "@/hooks/useDocuments";
import { useDocumentLinks, useCreateDocumentLink, useDeleteDocumentLink } from "@/hooks/useDocumentLinks";
import { useCreateQuerySession } from "@/hooks/useExcelQuery";
import { getFileConfig, formatFileSize, formatDate, getCategoryColor } from "@/lib/file-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CSV_MIME = "text/csv";
const ANALYZABLE_MIME_TYPES = [XLSX_MIME, CSV_MIME];

interface DocumentDetailsProps {
  doc: Document | null;
  onClose: () => void;
}

export function DocumentDetails({ doc, onClose }: DocumentDetailsProps) {
  const navigate = useNavigate();
  const deleteMutation = useDeleteDocument();
  const { data: links = [] } = useDocumentLinks(doc?.id);
  const { data: allDocs = [] } = useDocuments();
  const createLink = useCreateDocumentLink();
  const deleteLink = useDeleteDocumentLink();
  const createQuerySession = useCreateQuerySession();
  const [targetId, setTargetId] = useState<string>("");
  const [label, setLabel] = useState<string>("");

  if (!doc) return null;

  const handleAnalyze = async () => {
    const session = await createQuerySession.mutateAsync(doc.id);
    onClose();
    navigate(`/query-excel/${session.id}`);
  };

  const fileConfig = getFileConfig(doc.file_type);
  const FileIcon = fileConfig.icon;
  const entities = doc.extracted_entities || {};

  const handleDownload = () => {
    const { data } = supabase.storage.from("documents").getPublicUrl(doc.file_path);
    window.open(data.publicUrl, "_blank");
  };

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(doc);
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-foreground/20 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          onClick={(e) => e.stopPropagation()}
          className="glass-card rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6"
        >
          {/* Header */}
          <div className="flex items-start gap-4 mb-6">
            <div className={`w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center shrink-0 ${fileConfig.color}`}>
              <FileIcon size={28} />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold font-display text-foreground truncate">{doc.original_filename}</h2>
              <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                <span>{fileConfig.label}</span>
                <span>•</span>
                <span>{formatFileSize(doc.file_size)}</span>
                <span>•</span>
                <span>{formatDate(doc.upload_date)}</span>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0">
              <X size={20} />
            </Button>
          </div>

          {doc.processing_status !== "completed" ? (
            <div className="flex items-center justify-center gap-3 py-12 text-muted-foreground">
              <Loader2 className="animate-spin" size={24} />
              <span>Analyse en cours...</span>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Category */}
              {doc.category && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
                    <Tag size={14} /> Catégorie
                  </h3>
                  <Badge className={getCategoryColor(doc.category)} variant="secondary">
                    {doc.category}
                  </Badge>
                </div>
              )}

              {/* Summary */}
              {doc.summary && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
                    <FileText size={14} /> Résumé
                  </h3>
                  <p className="text-foreground leading-relaxed bg-secondary/50 rounded-xl p-4">{doc.summary}</p>
                </div>
              )}

              {/* Keywords */}
              {doc.keywords?.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Mots-clés</h3>
                  <div className="flex flex-wrap gap-2">
                    {doc.keywords.map((kw) => (
                      <Badge key={kw} variant="outline">{kw}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Entities */}
              {(entities.dates?.length || entities.persons?.length || entities.amounts?.length) && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Entités extraites</h3>
                  <div className="space-y-2">
                    {entities.dates?.length ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <Calendar size={14} className="text-primary shrink-0" />
                        {entities.dates.map((d, i) => <Badge key={i} variant="secondary">{d}</Badge>)}
                      </div>
                    ) : null}
                    {entities.persons?.length ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <User size={14} className="text-accent shrink-0" />
                        {entities.persons.map((p, i) => <Badge key={i} variant="secondary">{p}</Badge>)}
                      </div>
                    ) : null}
                    {entities.amounts?.length ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <DollarSign size={14} className="text-success shrink-0" />
                        {entities.amounts.map((a, i) => <Badge key={i} variant="secondary">{a}</Badge>)}
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Linked Documents (réseau type Obsidian) */}
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
                  <Link2 size={14} /> Documents liés
                </h3>
                {links.length > 0 ? (
                  <div className="space-y-2 mb-3">
                    {links.map((l) => (
                      <div key={l.id} className="flex items-center gap-2 bg-secondary/50 rounded-xl p-3">
                        <Link2 size={14} className="text-primary shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{l.other.original_filename}</p>
                          {l.relation_label && (
                            <p className="text-xs text-muted-foreground italic">{l.relation_label}</p>
                          )}
                        </div>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteLink.mutate(l.id)}>
                          <Trash2 size={12} />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic mb-3">Aucun lien. Connecte ce document à d'autres pour que l'IA les utilise ensemble.</p>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <Select value={targetId} onValueChange={setTargetId}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Choisir un document à lier..." />
                    </SelectTrigger>
                    <SelectContent>
                      {allDocs
                        .filter((d) => d.id !== doc.id && !links.some((l) => l.other.id === d.id))
                        .map((d) => (
                          <SelectItem key={d.id} value={d.id}>{d.original_filename}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Relation (ex: annexe)"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    className="sm:w-48"
                  />
                  <Button
                    onClick={async () => {
                      if (!targetId) return;
                      await createLink.mutateAsync({ sourceId: doc.id, targetId, label });
                      setTargetId("");
                      setLabel("");
                    }}
                    disabled={!targetId || createLink.isPending}
                    className="gradient-bg text-primary-foreground border-0"
                  >
                    <Plus size={16} className="mr-1" /> Lier
                  </Button>
                </div>
              </div>


              {/* Content Preview */}
              {doc.content_text && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Aperçu du contenu</h3>
                  <p className="text-sm text-muted-foreground bg-secondary/50 rounded-xl p-4 font-mono whitespace-pre-wrap">
                    {doc.content_text.slice(0, 500)}
                    {doc.content_text.length > 500 ? "..." : ""}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 mt-6 pt-4 border-t border-border">
            {ANALYZABLE_MIME_TYPES.includes(doc.file_type) && (
              <Button
                onClick={handleAnalyze}
                disabled={createQuerySession.isPending}
                variant="outline"
                className="flex-1"
              >
                <Table2 size={16} className="mr-2" /> Analyser
              </Button>
            )}
            <Button onClick={handleDownload} className="gradient-bg text-primary-foreground border-0 flex-1">
              <Download size={16} className="mr-2" /> Télécharger
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              <Trash2 size={16} className="mr-2" /> Supprimer
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
