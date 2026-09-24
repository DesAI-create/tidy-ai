import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderInput,
  FolderMinus,
  FolderOpen,
  FolderPlus,
  Inbox,
  Loader2,
  MessagesSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Square,
  SquarePen,
  Trash2,
  X,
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
import { MessageBubble, ThinkingPill } from "@/components/MessageBubble";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

export default function Chat() {
  const { threadId } = useParams<{ threadId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: conversations = [], isSuccess: conversationsLoaded } = useConversations();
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

  // On /chat sans fil : réutiliser une conversation encore vierge, sinon en créer
  // une seule fois. Le garde-fou empêche les créations en double (StrictMode,
  // re-rendus, retours sur /chat).
  const { mutate: createThread } = createConvo;
  const autoThreadRef = useRef(false);
  useEffect(() => {
    if (threadId) {
      autoThreadRef.current = false;
      return;
    }
    if (!user || !conversationsLoaded || autoThreadRef.current) return;
    autoThreadRef.current = true;
    const unused = conversations.find((c) => c.title === "Nouvelle conversation");
    if (unused) {
      navigate(`/chat/${unused.id}`, { replace: true });
      return;
    }
    createThread(undefined, {
      onSuccess: (c) => navigate(`/chat/${c.id}`, { replace: true }),
    });
  }, [threadId, user, conversationsLoaded, conversations, createThread, navigate]);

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
              className="mx-0.5 inline-flex items-center rounded-md bg-olive-light/30 px-1.5 py-px align-baseline text-xs font-semibold text-olive-dark transition-colors hover:bg-olive-light/50"
              title={src.filename}
            >
              Doc {idx}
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
          "group flex items-center gap-1 rounded-2xl transition-all",
          isActive ? "bg-card shadow-[0_8px_20px_-12px_rgba(51,63,15,0.35)]" : "hover:bg-card/60"
        )}
      >
        {isEditing ? (
          <div className="flex flex-1 items-center gap-1 px-2 py-1.5">
            <Input
              autoFocus
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") setEditingConvoId(null);
              }}
              className="h-8 rounded-xl text-sm"
            />
            <button onClick={commitRename} aria-label="Valider" className="rounded-full p-1.5 text-olive-dark hover:bg-tint">
              <Check size={14} />
            </button>
            <button onClick={() => setEditingConvoId(null)} aria-label="Annuler" className="rounded-full p-1.5 text-sage hover:bg-tint">
              <X size={14} />
            </button>
          </div>
        ) : (
          <>
            <button
              onClick={() => navigate(`/chat/${c.id}`)}
              onDoubleClick={() => startRename(c)}
              className="min-w-0 flex-1 px-3 py-[9px] text-left"
            >
              <p className={cn("truncate text-[13.5px]", isActive ? "font-medium" : "font-normal")}>{c.title}</p>
              <p className="mt-0.5 text-[11.5px] text-sage">
                {formatDistanceToNow(new Date(c.updated_at), { addSuffix: true, locale: fr })}
              </p>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  aria-label="Options"
                  className="p-2 text-sage opacity-0 transition hover:text-foreground focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                >
                  <MoreHorizontal size={15} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={() => startRename(c)}>
                  <Pencil size={14} className="mr-2 text-sage" /> Renommer
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <FolderInput size={14} className="mr-2 text-sage" /> Lier à un projet
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-56">
                    <DropdownMenuLabel className="text-xs text-sage">Projets</DropdownMenuLabel>
                    {projects.length === 0 && (
                      <p className="px-2 py-1.5 text-xs text-sage">Aucun projet</p>
                    )}
                    {projects.map((p) => (
                      <DropdownMenuItem
                        key={p.id}
                        onClick={() => assignConvo.mutate({ id: c.id, projectId: p.id })}
                      >
                        <Folder size={14} className="mr-2 text-sage" /> {p.name}
                        {c.project_id === p.id && <Check size={14} className="ml-auto text-olive-dark" />}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-olive" onClick={() => setNewProjectOpen(true)}>
                      <Plus size={14} className="mr-2" /> Nouveau projet…
                    </DropdownMenuItem>
                    {c.project_id && (
                      <DropdownMenuItem onClick={() => assignConvo.mutate({ id: c.id, projectId: null })}>
                        <FolderMinus size={14} className="mr-2 text-sage" /> Retirer du projet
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

  const sourceChips = (list: NonNullable<ConversationMessage["sources"]>) => (
    <div className="flex flex-wrap gap-2">
      {list.map((s) => (
        <button
          key={s.id + s.index}
          onClick={() => setSelectedDocId(s.id)}
          className="inline-flex h-[30px] items-center gap-[7px] rounded-full bg-card pl-1 pr-3 text-[12.5px] shadow-[0_4px_12px_-8px_rgba(18,18,18,0.3)] transition-transform hover:scale-[1.02]"
        >
          <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-olive-light dark:bg-olive-light dark:text-[#121212]">
            {s.index}
          </span>
          {s.filename}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:h-full lg:flex-row lg:p-0">
      {/* Liste des conversations */}
      <nav className="surface-glass relative flex max-h-[40vh] w-full shrink-0 flex-col gap-4 px-3 py-5 lg:max-h-none lg:w-[280px]">
        <div className="flex items-center gap-1.5 px-1.5">
          <h2 className="flex-1 text-2xl">Conversations</h2>
          <button
            type="button"
            onClick={() => setNewProjectOpen(true)}
            title="Nouveau projet"
            aria-label="Nouveau projet"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-[0_4px_12px_-6px_rgba(18,18,18,0.25)] transition-transform hover:scale-105"
          >
            <FolderPlus size={15} />
          </button>
          <button
            type="button"
            onClick={() => handleNewThread()}
            disabled={createConvo.isPending}
            title="Nouvelle conversation"
            aria-label="Nouvelle conversation"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background transition-transform hover:scale-105 disabled:opacity-50 dark:bg-olive-light dark:text-[#121212]"
          >
            <SquarePen size={15} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto">
          {conversations.length === 0 && projects.length === 0 && (
            <p className="p-3 text-xs text-sage">Aucune conversation. Commence ci-dessous !</p>
          )}

          {/* Projets */}
          {projects.map((p) => {
            const collapsed = collapsedProjects[p.id];
            const convs = grouped.byProject[p.id] || [];
            return (
              <div key={p.id} className="flex flex-col gap-0.5">
                <div className="group flex items-center gap-1 rounded-xl px-1">
                  <button
                    onClick={() => setCollapsedProjects((s) => ({ ...s, [p.id]: !s[p.id] }))}
                    className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground/75"
                  >
                    {collapsed ? <ChevronRight size={13} className="text-sage" /> : <ChevronDown size={13} className="text-sage" />}
                    {collapsed ? <Folder size={14} className="text-olive" /> : <FolderOpen size={14} className="text-olive" />}
                    <span className="flex-1 truncate">{p.name}</span>
                    <span className="rounded-full bg-tint px-[7px] py-px text-[11px] tracking-normal text-sage">{convs.length}</span>
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button aria-label="Options du projet" className="p-1 text-sage opacity-0 transition hover:text-foreground focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100">
                        <MoreHorizontal size={14} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem onClick={() => handleNewThread(p.id)}>
                        <Plus size={14} className="mr-2 text-sage" /> Nouvelle conv. ici
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          const name = prompt("Nom du projet", p.name);
                          if (name) renameProject.mutate({ id: p.id, name });
                        }}
                      >
                        <Pencil size={14} className="mr-2 text-sage" /> Renommer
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
                  <div className="ml-[15px] flex flex-col gap-0.5 border-l border-olive/35 pl-2.5">
                    {convs.length === 0 ? (
                      <p className="px-2 py-1 text-[11px] text-sage">Vide</p>
                    ) : (
                      convs.map(renderConvoItem)
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Sans projet */}
          {grouped.orphans.length > 0 && (
            <div className="flex flex-col gap-0.5">
              {projects.length > 0 && (
                <p className="flex items-center gap-2 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground/75">
                  <Inbox size={14} className="text-sage" /> Sans projet
                </p>
              )}
              {grouped.orphans.map(renderConvoItem)}
            </div>
          )}
        </div>
      </nav>

      {/* Zone de discussion */}
      <main className="relative flex min-h-[60vh] min-w-0 flex-1 flex-col lg:min-h-0">
        <header className="flex items-center gap-3 py-2.5 pl-4 pr-3 lg:pb-3.5 lg:pl-[18px]">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[26px] leading-[1.1]">{currentConvo?.title || "Chat documentaire"}</h1>
            {currentProject && (
              <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-sage">
                <Folder size={12} className="text-olive" /> {currentProject.name}
              </p>
            )}
          </div>
          {currentConvo && (
            <Button variant="outline" size="sm" className="h-[38px] bg-card/80 px-4 text-[13px]" onClick={() => startRename(currentConvo)}>
              <Pencil size={14} /> Renommer
            </Button>
          )}
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-32 pt-2 lg:px-5">
          <div className="mx-auto flex w-full max-w-[720px] flex-col gap-[26px]">
            {msgsLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="animate-spin text-sage" />
              </div>
            ) : messages.length === 0 && !pendingUserText ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center gap-3.5 py-16 text-center"
              >
                <div className="flex h-[72px] w-[72px] items-center justify-center rounded-3xl bg-gradient-to-br from-[#CFE3EB] to-[#E0E2B4] text-olive-dark shadow-[0_20px_40px_-20px_rgba(51,63,15,0.4)]">
                  <MessagesSquare size={28} />
                </div>
                <h2 className="mt-1.5 text-[40px] leading-tight tracking-[-0.015em]">
                  Discute avec tes <em>documents</em>
                </h2>
                <p className="max-w-[440px] text-[15px] leading-[1.55] text-sage">
                  Pose une question. Je croise tes documents et garde le fil de la conversation pour des suivis naturels.
                  {currentProject && " Le contexte des autres conversations du projet est partagé."}
                </p>
              </motion.div>
            ) : (
              <>
                {messages.map((m) => (
                  <MessageBubble key={m.id} role={m.role}>
                    <div className="whitespace-pre-wrap">{renderContent(m.content, m.sources)}</div>
                    {m.role === "assistant" && m.sources?.length > 0 && <div className="mt-3">{sourceChips(m.sources)}</div>}
                  </MessageBubble>
                ))}
                <AnimatePresence>
                  {/* Message de l'utilisateur en attente du premier jeton */}
                  {pendingUserText && (
                    <MessageBubble role="user" animate>
                      <div className="whitespace-pre-wrap">{pendingUserText}</div>
                    </MessageBubble>
                  )}
                  {/* Bulle de l'assistant en streaming */}
                  {(isStreaming || streamingContent) && (
                    <MessageBubble role="assistant" animate>
                      {streamingContent ? (
                        <div className="whitespace-pre-wrap">
                          {renderContent(streamingContent, streamingSources)}
                          {isStreaming && (
                            <span className="ml-0.5 inline-block h-[18px] w-2 animate-pulse rounded-sm bg-olive align-text-bottom" />
                          )}
                        </div>
                      ) : (
                        <ThinkingPill label="Tidy AI réfléchit…" />
                      )}
                      {streamingSources.length > 0 && <div className="mt-3">{sourceChips(streamingSources)}</div>}
                    </MessageBubble>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
        </div>

        {/* Composeur flottant */}
        <div className="absolute inset-x-0 bottom-3 mx-auto w-[calc(100%-2rem)] max-w-[760px] lg:bottom-4">
          <div className="flex min-h-[62px] items-center gap-3 rounded-[32px] bg-card/95 py-2 pl-[22px] pr-2 shadow-float backdrop-blur-xl focus-within:shadow-[0_24px_50px_-20px_rgba(18,18,18,0.3),0_0_0_1.5px_hsl(var(--olive)/0.5)]">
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
              placeholder="Pose ta question…"
              title="Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne"
              rows={1}
              className="max-h-40 min-h-[40px] flex-1 resize-none rounded-none border-0 bg-transparent p-0 py-2.5 text-[14.5px] shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              disabled={isStreaming || !threadId}
            />
            {isStreaming ? (
              <Button
                size="icon"
                onClick={cancelStream}
                variant="danger"
                className="h-[46px] w-[46px] shrink-0"
                title="Arrêter la génération"
                aria-label="Arrêter la génération"
              >
                <Square size={16} />
              </Button>
            ) : (
              <Button
                size="icon"
                onClick={handleSend}
                disabled={!input.trim() || !threadId}
                className="h-[46px] w-[46px] shrink-0"
                aria-label="Envoyer"
              >
                <ArrowUp size={18} />
              </Button>
            )}
          </div>
        </div>
      </main>

      <DocumentDetails doc={selectedDoc ?? null} onClose={() => setSelectedDocId(null)} />

      {/* Nouveau projet */}
      <Dialog open={newProjectOpen} onOpenChange={setNewProjectOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#EEF0D8] text-[#4A5A12] dark:bg-secondary dark:text-olive-light">
                <FolderPlus size={18} />
              </div>
              <DialogTitle className="text-[26px] font-normal">Nouveau projet</DialogTitle>
            </div>
          </DialogHeader>
          <p className="text-sm leading-normal text-sage">
            Regroupe plusieurs conversations sur une même tâche complexe. L'IA partage le contexte entre conversations d'un projet.
          </p>
          <div className="flex flex-col gap-[7px]">
            <label htmlFor="project-name" className="text-[13px] font-medium">Nom du projet</label>
            <Input
              id="project-name"
              autoFocus
              placeholder="Ex: Audit financier 2026"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleCreateProject(); }}
              className="h-[46px] rounded-[14px]"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => setNewProjectOpen(false)}>Annuler</Button>
            <Button onClick={handleCreateProject} disabled={!newProjectName.trim() || createProject.isPending}>
              Créer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
