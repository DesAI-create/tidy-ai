import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useRef, useState, useCallback } from "react";

export interface Conversation {
  id: string;
  title: string;
  project_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  sources: { index: number; filename: string; id: string }[];
  created_at: string;
}

export function useConversations() {
  return useQuery({
    queryKey: ["conversations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data as Conversation[];
    },
  });
}

export function useConversationMessages(conversationId: string | undefined) {
  return useQuery({
    queryKey: ["conversation-messages", conversationId],
    queryFn: async () => {
      if (!conversationId) return [];
      const { data, error } = await supabase
        .from("conversation_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as unknown as ConversationMessage[];
    },
    enabled: !!conversationId,
  });
}

export function useCreateConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non authentifié");
      const { data, error } = await supabase
        .from("conversations")
        .insert({ user_id: user.id })
        .select()
        .single();
      if (error) throw error;
      return data as Conversation;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["conversations"] }),
  });
}

export function useRenameConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: string; title: string }) => {
      const { error } = await supabase
        .from("conversations")
        .update({ title: vars.title.trim() || "Sans titre" })
        .eq("id", vars.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["conversations"] }),
  });
}

export function useAssignConversationToProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: string; projectId: string | null }) => {
      const { error } = await supabase
        .from("conversations")
        .update({ project_id: vars.projectId })
        .eq("id", vars.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["conversations"] }),
  });
}

export function useDeleteConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("conversations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      toast.success("Conversation supprimée");
    },
    onError: (e) => toast.error(`Erreur : ${e.message}`),
  });
}

// ── STREAMING HOOK ────────────────────────────────────────────────────────────

export interface StreamingState {
  streamingContent: string;
  streamingSources: { index: number; filename: string; id: string }[];
  isStreaming: boolean;
  error: string | null;
}

export function useStreamChat() {
  const qc = useQueryClient();
  const abortRef = useRef<AbortController | null>(null);

  const [state, setState] = useState<StreamingState>({
    streamingContent: "",
    streamingSources: [],
    isStreaming: false,
    error: null,
  });

  const send = useCallback(
    async (vars: {
      conversationId: string;
      messages: { role: "user" | "assistant"; content: string }[];
    }) => {
      // Cancel any ongoing stream
      abortRef.current?.abort();
      const abort = new AbortController();
      abortRef.current = abort;

      setState({ streamingContent: "", streamingSources: [], isStreaming: true, error: null });

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("Non authentifié");

        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
        const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

        const response = await fetch(
          `${supabaseUrl}/functions/v1/chat-documents`,
          {
            method: "POST",
            signal: abort.signal,
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
              apikey: anonKey,
            },
            body: JSON.stringify({
              conversationId: vars.conversationId,
              messages: vars.messages,
            }),
          }
        );

        if (!response.ok || !response.body) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Erreur HTTP ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let sources: { index: number; filename: string; id: string }[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";

          for (const part of parts) {
            const lines = part.split("\n");
            let eventType = "message";
            let dataStr = "";

            for (const line of lines) {
              if (line.startsWith("event: ")) eventType = line.slice(7).trim();
              else if (line.startsWith("data: ")) dataStr = line.slice(6).trim();
            }

            if (eventType === "sources") {
              try {
                sources = JSON.parse(dataStr);
                setState((s) => ({ ...s, streamingSources: sources }));
              } catch { /* ignore */ }
              continue;
            }

            if (eventType === "error") {
              try {
                const err = JSON.parse(dataStr);
                throw new Error(err.error || "Erreur du serveur");
              } catch (e) {
                throw e instanceof Error ? e : new Error("Erreur inconnue");
              }
            }

            if (dataStr === "[DONE]") break;

            try {
              const parsed = JSON.parse(dataStr);
              if (parsed.content) {
                setState((s) => ({
                  ...s,
                  streamingContent: s.streamingContent + parsed.content,
                }));
              }
            } catch { /* ignore malformed chunks */ }
          }
        }

        // Streaming complete — refresh DB data before clearing the local
        // streaming bubble, so the persisted message is already in the
        // "messages" list by the time it replaces it (avoids a duplicate
        // render of the same answer, and avoids a blank flash).
        await qc.invalidateQueries({ queryKey: ["conversation-messages", vars.conversationId] });
        qc.invalidateQueries({ queryKey: ["conversations"] });

        setState((s) => ({ ...s, isStreaming: false, streamingContent: "", streamingSources: [] }));
      } catch (err: unknown) {
        if ((err as Error)?.name === "AbortError") {
          setState((s) => ({ ...s, isStreaming: false }));
          return;
        }
        const msg = err instanceof Error ? err.message : "Erreur inconnue";
        setState((s) => ({ ...s, isStreaming: false, error: msg }));
        throw err;
      }
    },
    [qc]
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setState((s) => ({ ...s, isStreaming: false }));
  }, []);

  return { ...state, send, cancel };
}
