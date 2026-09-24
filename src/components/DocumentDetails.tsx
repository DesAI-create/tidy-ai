import { X, Download, Trash2, Calendar, User, Coins, Link2, Plus, Sparkles, type LucideIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Document, useDeleteDocument, useDocuments } from "@/hooks/useDocuments";
import { useDocumentLinks, useCreateDocumentLink, useDeleteDocumentLink } from "@/hooks/useDocumentLinks";
import { useCreateQuerySession } from "@/hooks/useExcelQuery";
import { getFileConfig, formatFileSize, formatDate, getCategoryColor } from "@/lib/file-utils";
import { cn } from "@/lib/utils";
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="eyebrow">{title}</div>
      {children}
    </div>
  );
}

function EntityRow({ icon: Icon, tint, values }: { icon: LucideIcon; tint: string; values: string[] }) {
  return (
    <>
      {values.map((v, i) => (
        <div key={`${v}-${i}`} className="flex min-w-0 items-center gap-[9px] rounded-[14px] bg-tint px-2.5 py-2 text-[13px]">
          <span className={cn("flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[9px]", tint)}>
            <Icon size={13} />
          </span>
          <span className="truncate">{v}</span>
        </div>
      ))}
    </>
  );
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
  const hasEntities = !!(entities.dates?.length || entities.persons?.length || entities.amounts?.length);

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
        className="fixed inset-0 z-50 bg-[rgba(214,224,228,0.45)] backdrop-blur-[6px] dark:bg-black/50"
        onClick={onClose}
      >
        <motion.aside
          initial={{ opacity: 0, x: 32 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 32 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-4 right-4 top-4 flex w-[520px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[28px] bg-card/95 shadow-drawer backdrop-blur-[28px]"
        >
          <header className="flex items-center gap-3.5 px-[22px] pb-[18px] pt-[22px]">
            <div className={cn("flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px]", fileConfig.tile)}>
              <FileIcon size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[22px] leading-[1.15]">{doc.original_filename}</h2>
              <div className="mt-[3px] text-[12.5px] text-sage">
                {fileConfig.label} · {formatFileSize(doc.file_size)} · ajouté le {formatDate(doc.upload_date)}
              </div>
            </div>
            <Button variant="secondary" size="icon" onClick={onClose} className="h-10 w-10 shrink-0" aria-label="Fermer">
              <X size={17} />
            </Button>
          </header>

          <div className="flex-1 overflow-y-auto px-[22px] pb-5">
            {doc.processing_status !== "completed" ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 p-10 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[conic-gradient(from_0deg,#BDBF6B,#A9CFE0,rgba(169,207,224,0))]">
                  <div className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-card text-olive">
                    <Sparkles size={20} className="animate-pulse" />
                  </div>
                </div>
                <div className="font-display text-2xl">Analyse en cours…</div>
                <div className="max-w-[300px] text-sm leading-normal text-sage">
                  Tidy AI extrait le résumé, la catégorie, les mots-clés et les entités.
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {doc.category && (
                  <Section title="Catégorie">
                    <span className={cn("self-start rounded-full px-3 py-1 text-[12.5px] font-medium", getCategoryColor(doc.category))}>
                      {doc.category}
                    </span>
                  </Section>
                )}

                {doc.summary && (
                  <Section title="Résumé">
                    <div className="text-pretty rounded-[18px] bg-gradient-to-br from-sky/25 to-olive-light/15 px-4 py-3.5 text-sm leading-relaxed">
                      {doc.summary}
                    </div>
                  </Section>
                )}

                {doc.keywords?.length > 0 && (
                  <Section title="Mots-clés">
                    <div className="flex flex-wrap gap-1.5">
                      {doc.keywords.map((kw) => (
                        <span key={kw} className="rounded-full bg-tint px-[11px] py-1 text-[12.5px] text-foreground/75">
                          {kw}
                        </span>
                      ))}
                    </div>
                  </Section>
                )}

                {hasEntities && (
                  <Section title="Entités extraites">
                    <div className="grid grid-cols-2 gap-1.5">
                      <EntityRow icon={Calendar} tint="bg-[#E4EEF3] text-[#2F5A6E]" values={entities.dates ?? []} />
                      <EntityRow icon={User} tint="bg-[#F1E6EC] text-[#6B3551]" values={entities.persons ?? []} />
                      <EntityRow icon={Coins} tint="bg-[#EEF0D8] text-[#4A5A12]" values={entities.amounts ?? []} />
                    </div>
                  </Section>
                )}

                <Section title="Documents liés">
                  {links.length > 0 ? (
                    <div className="flex flex-col gap-1">
                      {links.map((l) => (
                        <div key={l.id} className="flex items-center gap-2.5 rounded-[14px] bg-tint py-2 pl-3 pr-2 text-[13.5px]">
                          <Link2 size={14} className="shrink-0 text-olive" />
                          <span className="min-w-0 flex-1 truncate">{l.other.original_filename}</span>
                          {l.relation_label && <em className="font-display text-[15px] text-sage">{l.relation_label}</em>}
                          <button
                            type="button"
                            onClick={() => deleteLink.mutate(l.id)}
                            aria-label="Supprimer le lien"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-[14px] bg-tint px-3.5 py-3 text-[13px] leading-normal text-sage">
                      Aucun lien. Connecte ce document à d'autres pour que l'IA les utilise ensemble.
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5 sm:flex-row">
                    <Select value={targetId} onValueChange={setTargetId}>
                      <SelectTrigger className="h-10 flex-[1.4] rounded-[13px] text-[13px]">
                        <SelectValue placeholder="Choisir un document à lier…" />
                      </SelectTrigger>
                      <SelectContent>
                        {allDocs
                          .filter((d) => d.id !== doc.id && !links.some((l) => l.other.id === d.id))
                          .map((d) => (
                            <SelectItem key={d.id} value={d.id}>
                              {d.original_filename}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <Input
                      placeholder="Relation (ex: annexe)"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      className="h-10 flex-1 rounded-[13px] bg-secondary text-[13px] shadow-none"
                    />
                    <Button
                      variant="ai"
                      onClick={async () => {
                        if (!targetId) return;
                        await createLink.mutateAsync({ sourceId: doc.id, targetId, label });
                        setTargetId("");
                        setLabel("");
                      }}
                      disabled={!targetId || createLink.isPending}
                      className="h-10 px-4"
                    >
                      <Plus size={15} /> Lier
                    </Button>
                  </div>
                </Section>

                {doc.content_text && (
                  <Section title="Aperçu du contenu">
                    <p className="max-h-[140px] overflow-hidden whitespace-pre-wrap rounded-2xl bg-tint px-4 py-3.5 font-mono text-[11.5px] leading-[1.65] text-foreground/75">
                      {doc.content_text.slice(0, 500)}
                      {doc.content_text.length > 500 ? "..." : ""}
                    </p>
                  </Section>
                )}
              </div>
            )}
          </div>

          <footer className="flex items-center gap-2 bg-tint/60 px-[22px] py-4">
            <Button variant="danger" onClick={handleDelete} disabled={deleteMutation.isPending}>
              <Trash2 size={15} /> Supprimer
            </Button>
            <div className="ml-auto flex gap-2">
              {ANALYZABLE_MIME_TYPES.includes(doc.file_type) && (
                <Button variant="ai" onClick={handleAnalyze} disabled={createQuerySession.isPending}>
                  <Sparkles size={15} /> Analyser
                </Button>
              )}
              <Button onClick={handleDownload}>
                <Download size={15} /> Télécharger
              </Button>
            </div>
          </footer>
        </motion.aside>
      </motion.div>
    </AnimatePresence>
  );
}
