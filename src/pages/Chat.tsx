import { useEffect, useMemo, useRef, useState } from "react";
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
  MessageSquare,
  Sparkles,
  MoreHorizontal,
  Pencil,
  FolderPlus,
  Folder,
  FolderOpen,
  Check,
  X,
  ChevronRight,
  Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import {
  useConversations,
  useConversationMessages,
  useCreateConversation,
  useDeleteConversation,
  useRenameConversation,
  useAssignConversationToProject,
  useStreamChat,
  type ConversationMessage,
  type Conversation,
} from "@/hooks/useChat";
import {
  useProjects,
  useCreateProject,
  useRenameProject,
  useDeleteProject,
} from "@/hooks/useProjects";
import { useDocument } from "@/hooks/useDocuments";
import { DocumentDetails } from "@/components/DocumentDetails";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

type PendingMessage = { role: "user" | "assistant"; content: string };

export default function Chat() {
  const { threadId } = useParams<{ threadId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: conversations = [] } = useConversations();
  const { data: projects = [] } = useProjects();
  const { data: messages = [], isLoading: msgsLoading } = useConversationMessages(threadId);
  const createConvo = useCreateConversation();
  const deleteConvo = useDeleteConversation();
  const renameConvo = useRenameConversation();
  const assignConvo = useAssignConversationToProject();
  const { send: sendStream, streamingContent, streamingSources, isStreaming, cancel: cancelStream } = useStreamChat();

  const createProject = useCreateProject();
  const renameProject = useRenameProject();
  const deleteProject = useDeleteProject();

  const [input, setInput] = useState("");
  const [pendingUserText, setPendingUserText] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const { data: selectedDoc } = useDocument(selectedDocId || "");

  const [editingConvoId, setEditingConvoId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [collapsedProjects, setCollapsedProjects] = useState<Record<string, boolean>>({});
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const currentConvo = conversations.find((c) => c.id === threadId);
  const currentProject = projects.find((p) => p.id === currentConvo?.project_id);

  const grouped = useMemo(() => {
    const byProject: Record<string, Conversation[]> = {};
    const orphans: Conversation[] = [];
    conversations.forEach((c) => {
      if (c.project_id) {
        (byProject[c.project_id] ||= []).push(c);
      } else {
        orphans.push(c);
      }
    });
    return { byProject, orphans };
  }, [conversations]);

  // Auto-create thread if none on /chat
  useEffect(() => {
    if (!user) return;
    if (threadId) return;
    if (createConvo.isPending) return;
    createConvo.mutate(undefined, {
      onSuccess: (c) => navigate(`/chat/${c.id}`, { replace: true }),
    });
  }, [threadId, user, createConvo, navigate]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [threadId, isStreaming]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, pendingUserText, streamingContent, isStreaming]);

  const handleSend = async () => {
    if (!input.trim() || !threadId || isStreaming) return;
    const text = input.trim();
    setInput("");
    const history = [
      ...messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user" as const, content: text },
    ];
    setPendingUserText(text);
    try {
      await sendStream({ conversationId: threadId, messages: history });
    } catch (e) {
      const err = e instanceof Error ? e.message : "Erreur inconnue";
      alert(err);
    } finally {
      setPendingUserText(null);
    }
  };

  const handleNewThread = async (projectId?: string) => {
    const c = await createConvo.mutateAsync();
    if (projectId) {
      await assignConvo.mutateAsync({ id: c.id, projectId });
    }
    navigate(`/chat/${c.id}`);
  };

  const startRename = (c: Conversation) => {
    setEditingConvoId(c.id);
    setEditingTitle(c.title);
  };
  const commitRename = async () => {
    if (!editingConvoId) return;
    await renameConvo.mutateAsync({ id: editingConvoId, title: editingTitle });
    setEditingConvoId(null);
  };

  const handleCreateProject = async () => {
    if (!newProjectName.trim()) return;
    await createProject.mutateAsync(newProjectName);
    setNewProjectName("");
    setNewProjectOpen(false);
  };

  const renderContent = (content: string, sources?: ConversationMessage["sources"]) => {
    if (!sources || sources.length === 0) return content;
    const parts = content.split(/(\[Doc \d+\])/g);
    return parts.map((part, i) => {
      const match = part.match(/\[Doc (\d+)\]/);
      if (match) {
        const idx = parseInt(match[1], 10);
        const src = sources.find((s) => s.index === idx);
        if (src) {
          return (
            <button
              key={i}
              onClick={() => setSelectedDocId(src.id)}
              className="inline-flex items-center text-xs font-medium px-1.5 py-0.5 mx-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20 transition-colors align-baseline"
              title={src.filename}
            >
              [Doc {idx}]
            </button>
          );
        }
      }
      return <span key={i}>{part}</span>;
    });
  };

  const renderConvoItem = (c: Conversation) => {
    const isActive = threadId === c.id;
    const isEditing = editingConvoId === c.id;
    return (
      <div
        key={c.id}
        className={cn(
          "group flex items-center gap-1 rounded-lg transition-colors",
          isActive ? "bg-primary/10" : "hover:bg-muted/50"
        )}
      >
        {isEditing ? (
          <div className="flex-1 flex items-center gap-1 px-2 py-1">
            <Input
              autoFocus
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") setEditingConvoId(null);
              }}
              className="h-7 text-sm"
            />
            <button onClick={commitRename} className="p-1 text-primary hover:bg-primary/10 rounded">
              <Check size={14} />
            </button>
            <button onClick={() => setEditingConvoId(null)} className="p-1 text-muted-foreground hover:bg-muted rounded">
              <X size={14} />
            </button>
          </div>
        ) : (
          <>
            <button
              onClick={() => navigate(`/chat/${c.id}`)}
              onDoubleClick={() => startRename(c)}
              className="flex-1 text-left px-3 py-2 min-w-0"
            >
              <p className={cn(
                "text-sm font-medium truncate",
                isActive ? "text-primary" : "text-foreground"
              )}>
                {c.title}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {formatDistanceToNow(new Date(c.updated_at), { addSuffix: true, locale: fr })}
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
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={() => startRename(c)}>
                  <Pencil size={14} className="mr-2" /> Renommer
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Link2 size={14} className="mr-2" /> Lier à un projet
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-56">
                    <DropdownMenuLabel className="text-xs">Projets</DropdownMenuLabel>
                    {projects.length === 0 && (
                      <p className="px-2 py-1.5 text-xs text-muted-foreground">Aucun projet</p>
                    )}
                    {projects.map((p) => (
                      <DropdownMenuItem
                        key={p.id}
                        onClick={() => assignConvo.mutate({ id: c.id, projectId: p.id })}
                      >
                        <Folder size={14} className="mr-2" /> {p.name}
                        {c.project_id === p.id && <Check size={14} className="ml-auto text-primary" />}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setNewProjectOpen(true)}>
                      <FolderPlus size={14} className="mr-2" /> Nouveau projet…
                    </DropdownMenuItem>
                    {c.project_id && (
                      <DropdownMenuItem onClick={() => assignConvo.mutate({ id: c.id, projectId: null })}>
                        <X size={14} className="mr-2" /> Retirer du projet
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => {
                    if (confirm("Supprimer cette conversation ?")) {
                      deleteConvo.mutate(c.id, {
                        onSuccess: () => {
                          if (threadId === c.id) navigate("/chat", { replace: true });
                        },
                      });
                    }
                  }}
                >
                  <Trash2 size={14} className="mr-2" /> Supprimer
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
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
          <h2 className="font-bold font-display gradient-text text-lg flex-1">Conversations</h2>
          <Button size="icon" variant="ghost" onClick={() => setNewProjectOpen(true)} title="Nouveau projet">
            <FolderPlus size={18} />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => handleNewThread()} disabled={createConvo.isPending} title="Nouvelle conversation">
            <Plus size={20} />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[40vh] md:max-h-none">
          {conversations.length === 0 && projects.length === 0 && (
            <p className="text-xs text-muted-foreground p-3">Aucune conversation. Commence ci-dessous !</p>
          )}

          {/* Projects */}
          {projects.map((p) => {
            const collapsed = collapsedProjects[p.id];
            const convs = grouped.byProject[p.id] || [];
            return (
              <div key={p.id} className="mb-2">
                <div className="group flex items-center gap-1 px-1 py-1 rounded-md hover:bg-muted/30">
                  <button
                    onClick={() => setCollapsedProjects((s) => ({ ...s, [p.id]: !s[p.id] }))}
                    className="flex items-center gap-1.5 flex-1 min-w-0 text-left"
                  >
                    <ChevronRight
                      size={14}
                      className={cn("text-muted-foreground transition-transform", !collapsed && "rotate-90")}
                    />
                    {collapsed ? <Folder size={14} className="text-primary" /> : <FolderOpen size={14} className="text-primary" />}
                    <span className="text-xs font-semibold uppercase tracking-wide truncate">{p.name}</span>
                    <span className="text-[10px] text-muted-foreground ml-auto">{convs.length}</span>
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground transition">
                        <MoreHorizontal size={14} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem onClick={() => handleNewThread(p.id)}>
                        <Plus size={14} className="mr-2" /> Nouvelle conv. ici
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          const name = prompt("Nom du projet", p.name);
                          if (name) renameProject.mutate({ id: p.id, name });
                        }}
                      >
                        <Pencil size={14} className="mr-2" /> Renommer
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => {
                          if (confirm(`Supprimer le projet "${p.name}" ? Les conversations seront conservées.`)) {
                            deleteProject.mutate(p.id);
                          }
                        }}
                      >
                        <Trash2 size={14} className="mr-2" /> Supprimer
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {!collapsed && (
                  <div className="ml-3 pl-2 border-l border-border/40 space-y-0.5">
                    {convs.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground px-2 py-1">Vide</p>
                    ) : (
                      convs.map(renderConvoItem)
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Orphans */}
          {grouped.orphans.length > 0 && (
            <div className="pt-2">
              {projects.length > 0 && (
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground px-2 py-1">
                  Sans projet
                </p>
              )}
              {grouped.orphans.map(renderConvoItem)}
            </div>
          )}
        </div>
      </aside>

      {/* Chat area */}
      <main className="flex-1 flex flex-col md:h-[calc(100vh-5rem)]">
        <header className="hidden md:flex items-center gap-3 px-6 py-4 border-b border-border/50">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft size={20} />
          </Button>
          <MessageSquare className="text-primary" size={18} />
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-foreground truncate">
              {currentConvo?.title || "Chat documentaire"}
            </h1>
            {currentProject && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Folder size={11} /> {currentProject.name}
              </p>
            )}
          </div>
          {currentConvo && (
            <Button variant="ghost" size="sm" onClick={() => startRename(currentConvo)}>
              <Pencil size={14} className="mr-1.5" /> Renommer
            </Button>
          )}
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {msgsLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="animate-spin text-muted-foreground" />
              </div>
            ) : messages.length === 0 && !pendingUserText ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-12"
              >
                <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <Sparkles className="text-primary" size={28} />
                </div>
                <h2 className="text-xl font-bold font-display text-foreground mb-2">
                  Discute avec tes documents
                </h2>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Pose une question. Je croise tes documents et garde le fil de la conversation pour des suivis naturels.
                  {currentProject && " Le contexte des autres conversations du projet est partagé."}
                </p>
              </motion.div>
            ) : (
              <>
                {messages.map((m) => (
                  <MessageBubble key={m.id} role={m.role}>
                    <div className="whitespace-pre-wrap leading-relaxed">
                      {renderContent(m.content, m.sources)}
                    </div>
                    {m.role === "assistant" && m.sources?.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-border/40 flex flex-wrap gap-1.5">
                        {m.sources.map((s) => (
                          <button
                            key={s.id + s.index}
                            onClick={() => setSelectedDocId(s.id)}
                            className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition"
                          >
                            [{s.index}] {s.filename}
                          </button>
                        ))}
                      </div>
                    )}
                  </MessageBubble>
                ))}
                <AnimatePresence>
                  {/* User's pending message while waiting for first token */}
                  {pendingUserText && (
                    <MessageBubble role="user" animate>
                      <div className="whitespace-pre-wrap">{pendingUserText}</div>
                    </MessageBubble>
                  )}
                  {/* Live streaming assistant bubble */}
                  {(isStreaming || streamingContent) && (
                    <MessageBubble role="assistant" animate>
                      <div className="whitespace-pre-wrap leading-relaxed">
                        {streamingContent
                          ? renderContent(streamingContent, streamingSources)
                          : (
                            <div className="flex items-center gap-2 text-muted-foreground text-sm">
                              <Loader2 className="animate-spin" size={14} />
                              Tidy AI réfléchit…
                            </div>
                          )}
                        {isStreaming && streamingContent && (
                          <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-pulse align-text-bottom" />
                        )}
                      </div>
                      {streamingSources.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-border/40 flex flex-wrap gap-1.5">
                          {streamingSources.map((s) => (
                            <button
                              key={s.id + s.index}
                              onClick={() => setSelectedDocId(s.id)}
                              className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition"
                            >
                              [{s.index}] {s.filename}
                            </button>
                          ))}
                        </div>
                      )}
                    </MessageBubble>
                  )}
                </AnimatePresence>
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
                placeholder="Pose ta question (Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne)…"
                rows={1}
                className="resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 min-h-[40px] max-h-40 text-sm"
                  disabled={isStreaming || !threadId}
                />
              {isStreaming ? (
                <Button
                  size="icon"
                  onClick={cancelStream}
                  variant="destructive"
                  className="rounded-xl shrink-0"
                  title="Arrêter la génération"
                >
                  <X size={16} />
                </Button>
              ) : (
                <Button
                  size="icon"
                  onClick={handleSend}
                  disabled={!input.trim() || !threadId}
                  className="rounded-xl shrink-0"
                >
                  <Send size={16} />
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>

      <DocumentDetails doc={selectedDoc ?? null} onClose={() => setSelectedDocId(null)} />

      {/* New project dialog */}
      <Dialog open={newProjectOpen} onOpenChange={setNewProjectOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nouveau projet</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Regroupe plusieurs conversations sur une même tâche complexe. L'IA partage le contexte entre conversations d'un projet.
          </p>
          <Input
            autoFocus
            placeholder="Ex: Audit financier 2026"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleCreateProject(); }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setNewProjectOpen(false)}>Annuler</Button>
            <Button onClick={handleCreateProject} disabled={!newProjectName.trim() || createProject.isPending}>
              Créer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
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
    <Wrapper
      {...animProps}
      className={cn("flex gap-3", isUser ? "flex-row-reverse" : "flex-row")}
    >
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
          isUser
            ? "bg-primary text-primary-foreground"
            : "text-foreground"
        )}
      >
        {children}
      </div>
    </Wrapper>
  );
}
