import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  CircleCheck,
  Code,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Loader2,
  MoreHorizontal,
  Plus,
  Table2,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { useAuth } from "@/hooks/useAuth";
import {
  useQuerySessions,
  useQuerySessionMessages,
  useCreateQuerySession,
  useDeleteQuerySession,
  useStreamExcelQuery,
  useExportQueryResult,
  type QuerySession,
} from "@/hooks/useExcelQuery";
import { useDocuments, useDocument } from "@/hooks/useDocuments";
import { MessageBubble } from "@/components/MessageBubble";
import { QueryResultTable } from "@/components/QueryResultTable";
import { cn } from "@/lib/utils";
import { formatDate, formatFileSize, getFileConfig } from "@/lib/file-utils";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CSV_MIME = "text/csv";
const SUPPORTED_MIME_TYPES = [XLSX_MIME, CSV_MIME];
const LARGE_FILE_ROW_THRESHOLD = 300_000;

export default function QueryExcel() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: sessions = [] } = useQuerySessions();
  const { data: messages = [], isLoading: msgsLoading } = useQuerySessionMessages(sessionId);
  const { data: xlsxDocuments = [] } = useDocuments();
  const createSession = useCreateQuerySession();
  const deleteSession = useDeleteQuerySession();
  const exportResult = useExportQueryResult();
  const { send: sendStream, understanding, code, result, isStreaming, error: streamError } = useStreamExcelQuery();

  const currentSession = sessions.find((s) => s.id === sessionId);
  const { data: currentDoc } = useDocument(currentSession?.document_id || "");

  const [input, setInput] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [sessionId, isStreaming]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, pendingQuestion, understanding, code, result, isStreaming]);

  const handleSelectDocument = async (doc: { id: string }) => {
    const session = await createSession.mutateAsync(doc.id);
    navigate(`/query-excel/${session.id}`);
  };

  const handleSend = async () => {
    if (!input.trim() || !sessionId || isStreaming) return;
    const question = input.trim();
    setInput("");
    setPendingQuestion(question);
    try {
      await sendStream({ sessionId, question });
    } catch (e) {
      const err = e instanceof Error ? e.message : "Erreur inconnue";
      alert(err);
    } finally {
      setPendingQuestion(null);
    }
  };

  const schemaRowCount = (currentSession?.schema_snapshot as { row_count?: number } | null)?.row_count;
  const isLargeFile = !!schemaRowCount && schemaRowCount > LARGE_FILE_ROW_THRESHOLD;


  const renderSessionItem = (s: QuerySession) => {
    const isActive = sessionId === s.id;
    return (
      <div
        key={s.id}
        className={cn(
          "group flex items-center gap-1 rounded-2xl pr-1 transition-all",
          isActive ? "bg-card shadow-[0_8px_20px_-12px_rgba(51,63,15,0.35)]" : "hover:bg-card/60"
        )}
      >
        <button
          onClick={() => navigate(`/query-excel/${s.id}`)}
          className="flex min-w-0 flex-1 items-center gap-2.5 p-2.5 text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#E9EDD2] text-[#4A5A12]">
            <FileSpreadsheet size={14} />
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate text-[13.5px]", isActive && "font-medium")}>{s.title}</span>
            <span className="mt-0.5 block text-[11.5px] text-sage">
              {formatDistanceToNow(new Date(s.updated_at), { addSuffix: true, locale: fr })}
            </span>
          </span>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              aria-label="Options"
              className="p-2 text-sage opacity-0 transition hover:text-foreground focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
            >
              <MoreHorizontal size={14} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => {
                if (confirm("Supprimer cette analyse ?")) {
                  deleteSession.mutate(s.id, {
                    onSuccess: () => {
                      if (sessionId === s.id) navigate("/query-excel", { replace: true });
                    },
                  });
                }
              }}
            >
              <Trash2 size={14} className="mr-2" /> Supprimer
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const supportedDocs = xlsxDocuments.filter((d) => SUPPORTED_MIME_TYPES.includes(d.file_type));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:h-full lg:flex-row lg:p-0">
      {/* Liste des analyses */}
      <nav className="surface-glass flex max-h-[40vh] w-full shrink-0 flex-col gap-3 px-3 py-5 lg:max-h-none lg:w-[280px]">
        <div className="flex items-center gap-1.5 px-1.5 pb-1">
          <h2 className="flex-1 text-2xl">Analyses</h2>
          <button
            type="button"
            onClick={() => navigate("/query-excel")}
            title="Nouvelle analyse"
            aria-label="Nouvelle analyse"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background transition-transform hover:scale-105 dark:bg-olive-light dark:text-[#121212]"
          >
            <Plus size={15} />
          </button>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {sessions.length === 0 && <p className="p-3 text-xs text-sage">Aucune analyse pour l'instant.</p>}
          {sessions.map(renderSessionItem)}
        </div>
      </nav>

      {/* Zone principale */}
      <main className="relative flex min-h-[60vh] min-w-0 flex-1 flex-col lg:min-h-0">
        {!sessionId ? (
          <div className="flex-1 overflow-y-auto px-4 pb-10 pt-8 lg:px-10 lg:pt-14">
            <div className="mx-auto flex w-full max-w-[840px] flex-col gap-[22px]">
              <div className="flex h-[60px] w-[60px] items-center justify-center rounded-[20px] bg-gradient-to-br from-[#DCE9C9] to-[#E6E8C4] text-olive-dark">
                <Table2 size={24} />
              </div>
              <h1 className="text-[44px] leading-[1.05] tracking-[-0.02em]">
                Analyse un fichier <em>Excel</em> ou <em>CSV</em>
              </h1>
              <p className="text-[15px] text-sage">
                Choisis un fichier .xlsx ou .csv pour lui poser des questions en langage naturel.
              </p>
              {supportedDocs.length === 0 ? (
                <div className="rounded-3xl bg-card/70 p-7 text-center text-[14.5px] text-sage">
                  Aucun fichier Excel ou CSV dans ta bibliothèque pour le moment.
                </div>
              ) : (
                <div className="mt-1.5 grid grid-cols-1 gap-3.5 xl:grid-cols-2">
                  {supportedDocs.map((doc) => {
                    const cfg = getFileConfig(doc.file_type);
                    const Icon = cfg.icon;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => handleSelectDocument(doc)}
                        disabled={createSession.isPending}
                        className="surface-hover group flex items-center gap-3.5 rounded-3xl p-[18px] text-left disabled:opacity-60"
                      >
                        <span className={cn("flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px]", cfg.tile)}>
                          <Icon size={20} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14.5px] font-medium">{doc.original_filename}</span>
                          <span className="mt-[3px] block text-[12.5px] text-sage">
                            {cfg.label} · {formatFileSize(doc.file_size)} · {formatDate(doc.upload_date)}
                          </span>
                        </span>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint transition-colors group-hover:bg-foreground group-hover:text-background">
                          <ArrowRight size={16} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <header className="flex items-center gap-3 py-2.5 pl-4 pr-3 lg:pl-[18px]">
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[#E9EDD2] text-[#4A5A12]">
                <FileSpreadsheet size={17} />
              </span>
              <h1 className="min-w-0 flex-1 truncate text-[26px] leading-[1.1]">{currentDoc?.original_filename || "Analyse Excel"}</h1>
            </header>

            {isLargeFile && (
              <div className="mx-4 mb-2 flex items-start gap-2.5 rounded-[18px] bg-warning/15 px-4 py-2.5 text-[13.5px] text-[#4E3A0E] dark:text-warning lg:mx-[18px]">
                <TriangleAlert size={16} className="mt-0.5 shrink-0 text-[#9C6B12]" />
                <p>
                  Ce fichier contient environ {schemaRowCount?.toLocaleString("fr-FR")} lignes — les calculs peuvent
                  être plus lents ou échouer sur des opérations très volumineuses.
                </p>
              </div>
            )}

            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-32 pt-2.5 lg:px-5">
              <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5">
                {msgsLoading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="animate-spin text-sage" />
                  </div>
                ) : messages.length === 0 && !pendingQuestion ? (
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mx-auto max-w-md py-12 text-center text-sm text-sage"
                  >
                    Pose une question sur ce fichier, par exemple « quelle est la somme des ventes par région ? ».
                  </motion.p>
                ) : (
                  <>
                    {messages.map((m) =>
                      m.role === "user" ? (
                        <MessageBubble key={m.id} role="user">
                          <div className="whitespace-pre-wrap">{m.content}</div>
                        </MessageBubble>
                      ) : (
                        <MessageBubble key={m.id} role="assistant">
                          <div className="flex flex-col gap-3">
                            <div className="whitespace-pre-wrap text-[14.5px] leading-[1.65]">{m.content}</div>
                            {m.generated_code && <CodeBlock code={m.generated_code} />}
                            {m.error_message && <ErrorNote message={m.error_message} />}
                            {m.result_preview && (
                              <>
                                <QueryResultTable result={m.result_preview} />
                                <Button
                                  size="sm"
                                  className="h-10 self-start px-[18px] text-[13.5px]"
                                  onClick={() => exportResult.mutate({ sessionId, queryMessageId: m.id })}
                                  disabled={exportResult.isPending}
                                >
                                  <Download size={14} /> Exporter en Excel
                                </Button>
                              </>
                            )}
                          </div>
                        </MessageBubble>
                      )
                    )}

                    <AnimatePresence>
                      {pendingQuestion && (
                        <MessageBubble key="pending-question" role="user" animate>
                          <div className="whitespace-pre-wrap">{pendingQuestion}</div>
                        </MessageBubble>
                      )}

                      {isStreaming && (
                        <MessageBubble key="streaming-answer" role="assistant" animate>
                          <div className="flex flex-col gap-3">
                            {understanding ? (
                              <div className="whitespace-pre-wrap text-[14.5px] leading-[1.65]">{understanding}</div>
                            ) : (
                              <div className="flex items-center gap-2.5 text-[13.5px] text-sage">
                                <CircleCheck size={15} className="text-olive-dark" />
                                Je réfléchis à ta question…
                              </div>
                            )}
                            {code && <CodeBlock code={code} />}
                            {understanding && !result && (
                              <div className="inline-flex h-9 items-center gap-2.5 self-start rounded-full bg-card px-4 text-[13.5px] shadow-[0_6px_16px_-10px_rgba(18,18,18,0.3)]">
                                <LoaderCircle size={15} className="animate-spin text-olive" />
                                Exécution en cours…
                              </div>
                            )}
                            {result && <QueryResultTable result={result} />}
                          </div>
                        </MessageBubble>
                      )}
                    </AnimatePresence>

                    {streamError && !isStreaming && (
                      <MessageBubble role="assistant">
                        <ErrorNote message={streamError} />
                      </MessageBubble>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Composeur flottant */}
            <div className="absolute inset-x-0 bottom-3 mx-auto w-[calc(100%-2rem)] max-w-[780px] lg:bottom-4">
              <div className="flex h-[62px] items-center gap-3 rounded-[32px] bg-card/95 pl-[22px] pr-2 shadow-float backdrop-blur-xl focus-within:shadow-[0_24px_50px_-20px_rgba(18,18,18,0.3),0_0_0_1.5px_hsl(var(--olive)/0.5)]">
                <Table2 size={18} className="shrink-0 text-sage" />
                <Textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Pose une question sur ce fichier…"
                  rows={1}
                  className="max-h-40 min-h-[40px] flex-1 resize-none rounded-none border-0 bg-transparent p-0 py-2.5 text-[14.5px] shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                  disabled={isStreaming}
                />
                <Button
                  size="icon"
                  onClick={handleSend}
                  disabled={!input.trim() || isStreaming || !user}
                  className="h-[46px] w-[46px] shrink-0"
                  aria-label="Envoyer"
                >
                  <ArrowUp size={18} />
                </Button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div className="rounded-[18px] bg-destructive/[0.08] px-4 py-3.5 text-sm leading-[1.55] text-[#7A3A2A] dark:text-[#E08A76]">
      {message}
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <Collapsible className="overflow-hidden rounded-2xl bg-tint">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium">
        <ChevronDown size={14} className="text-sage transition-transform group-data-[state=open]:rotate-180" />
        <Code size={14} className="text-sage" />
        Voir le code
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="overflow-x-auto whitespace-pre-wrap px-4 pb-3 pl-9 font-mono text-xs leading-[1.7] text-olive-dark">
          {code}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}
