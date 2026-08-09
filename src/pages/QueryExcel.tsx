import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Plus,
  Send,
  Bot,
  User,
  Loader2,
  Trash2,
  Table2,
  Sparkles,
  MoreHorizontal,
  Download,
  ChevronDown,
  AlertTriangle,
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
import { DocumentCard } from "@/components/DocumentCard";
import { QueryResultTable } from "@/components/QueryResultTable";
import { cn } from "@/lib/utils";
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
          "group flex items-center gap-1 rounded-lg transition-colors",
          isActive ? "bg-primary/10" : "hover:bg-muted/50"
        )}
      >
        <button
          onClick={() => navigate(`/query-excel/${s.id}`)}
          className="flex-1 text-left px-3 py-2 min-w-0"
        >
          <p className={cn("text-sm font-medium truncate", isActive ? "text-primary" : "text-foreground")}>
            {s.title}
          </p>
          <p className="text-[10px] text-muted-foreground">
            {formatDistanceToNow(new Date(s.updated_at), { addSuffix: true, locale: fr })}
          </p>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className="opacity-0 group-hover:opacity-100 p-2 text-muted-foreground hover:text-foreground transition"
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

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row pb-20">
      {/* Sidebar */}
      <aside className="md:w-72 md:border-r border-border/50 md:h-screen md:sticky md:top-0 flex flex-col">
        <div className="p-4 flex items-center gap-2 border-b border-border/50">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="md:hidden">
            <ArrowLeft size={20} />
          </Button>
          <h2 className="font-bold font-display gradient-text text-lg flex-1">Analyses</h2>
          <Button size="icon" variant="ghost" onClick={() => navigate("/query-excel")} title="Nouvelle analyse">
            <Plus size={20} />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[40vh] md:max-h-none">
          {sessions.length === 0 && (
            <p className="text-xs text-muted-foreground p-3">Aucune analyse pour l'instant.</p>
          )}
          {sessions.map(renderSessionItem)}
        </div>
      </aside>

      {/* Main area */}
      <main className="flex-1 flex flex-col md:h-[calc(100vh-5rem)]">
        <header className="hidden md:flex items-center gap-3 px-6 py-4 border-b border-border/50">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft size={20} />
          </Button>
          <Table2 className="text-primary" size={18} />
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-foreground truncate">
              {currentDoc?.original_filename || "Analyse Excel"}
            </h1>
          </div>
        </header>

        {!sessionId ? (
          <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
            <div className="max-w-3xl mx-auto">
              <div className="text-center py-8">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <Sparkles className="text-primary" size={28} />
                </div>
                <h2 className="text-xl font-bold font-display text-foreground mb-2">
                  Analyse un fichier Excel ou CSV
                </h2>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Choisis un fichier .xlsx ou .csv pour lui poser des questions en langage naturel.
                </p>
              </div>
              {xlsxDocuments.filter((d) => SUPPORTED_MIME_TYPES.includes(d.file_type)).length === 0 ? (
                <p className="text-sm text-muted-foreground text-center">
                  Aucun fichier Excel ou CSV dans ta bibliothèque pour le moment.
                </p>
              ) : (
                <div className="space-y-3">
                  {xlsxDocuments
                    .filter((d) => SUPPORTED_MIME_TYPES.includes(d.file_type))
                    .map((doc, i) => (
                      <DocumentCard key={doc.id} doc={doc} index={i} onViewDetails={handleSelectDocument} />
                    ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
              <div className="max-w-3xl mx-auto space-y-6">
                {isLargeFile && (
                  <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-foreground">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <p>
                      Ce fichier contient environ {schemaRowCount?.toLocaleString("fr-FR")} lignes — les calculs peuvent
                      être plus lents ou échouer sur des opérations très volumineuses.
                    </p>
                  </div>
                )}

                {msgsLoading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="animate-spin text-muted-foreground" />
                  </div>
                ) : messages.length === 0 && !pendingQuestion ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center py-12"
                  >
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      Pose une question sur ce fichier, par exemple « quelle est la somme des ventes par région ? ».
                    </p>
                  </motion.div>
                ) : (
                  <>
                    {messages.map((m) =>
                      m.role === "user" ? (
                        <MessageBubble key={m.id} role="user">
                          <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                        </MessageBubble>
                      ) : (
                        <MessageBubble key={m.id} role="assistant">
                          <div className="space-y-3">
                            <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                            {m.generated_code && <CodeBlock code={m.generated_code} />}
                            {m.error_message && (
                              <p className="text-sm text-destructive">{m.error_message}</p>
                            )}
                            {m.result_preview && (
                              <>
                                <QueryResultTable result={m.result_preview} />
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => exportResult.mutate({ sessionId, queryMessageId: m.id })}
                                  disabled={exportResult.isPending}
                                >
                                  <Download size={14} className="mr-1.5" /> Exporter en Excel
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
                          <div className="space-y-3">
                            {understanding ? (
                              <div className="whitespace-pre-wrap leading-relaxed">{understanding}</div>
                            ) : (
                              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                                <Loader2 className="animate-spin" size={14} />
                                Je réfléchis à ta question…
                              </div>
                            )}
                            {code && <CodeBlock code={code} />}
                            {understanding && !result && (
                              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                                <Loader2 className="animate-spin" size={14} />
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
                        <p className="text-sm text-destructive">{streamError}</p>
                      </MessageBubble>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Composer */}
            <div className="border-t border-border/50 px-4 md:px-8 py-4 bg-background/80 backdrop-blur-xl">
              <div className="max-w-3xl mx-auto">
                <div className="relative flex items-end gap-2 rounded-2xl border border-border bg-card p-2 focus-within:border-primary/50 transition-colors">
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
                    className="resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 min-h-[40px] max-h-40 text-sm"
                    disabled={isStreaming}
                  />
                  <Button
                    size="icon"
                    onClick={handleSend}
                    disabled={!input.trim() || isStreaming || !user}
                    className="rounded-xl shrink-0"
                  >
                    <Send size={16} />
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
        <ChevronDown size={12} />
        Voir le code
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="mt-2 rounded-lg bg-muted/50 p-3 text-xs font-mono whitespace-pre-wrap overflow-x-auto">
          {code}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}

function MessageBubble({
  role,
  children,
  animate,
}: {
  role: "user" | "assistant";
  children: React.ReactNode;
  animate?: boolean;
}) {
  const isUser = role === "user";
  const Wrapper = animate ? motion.div : "div";
  const animProps = animate
    ? { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 } }
    : {};
  return (
    <Wrapper {...animProps} className={cn("flex gap-3", isUser ? "flex-row-reverse" : "flex-row")}>
      <div
        className={cn(
          "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
          isUser ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
        )}
      >
        {isUser ? <User size={16} /> : <Bot size={16} />}
      </div>
      <div
        className={cn(
          "rounded-2xl px-4 py-2.5 text-sm max-w-[85%]",
          isUser ? "bg-primary text-primary-foreground" : "text-foreground"
        )}
      >
        {children}
      </div>
    </Wrapper>
  );
}
