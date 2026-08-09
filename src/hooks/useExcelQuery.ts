import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useRef, useState, useCallback } from "react";

export interface QuerySession {
  id: string;
  document_id: string;
  title: string;
  sandbox_session_id: string | null;
  schema_snapshot: unknown;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface QueryResultPreview {
  columns: string[];
  rows: unknown[][];
  total_rows: number;
  truncated: boolean;
}

export interface QueryMessage {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  generated_code: string | null;
  result_preview: QueryResultPreview | null;
  export_file_path: string | null;
  error_message: string | null;
  created_at: string;
}

export function useQuerySessions() {
  return useQuery({
    queryKey: ["query-sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("query_sessions")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data as QuerySession[];
    },
  });
}

export function useQuerySessionMessages(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["query-messages", sessionId],
    queryFn: async () => {
      if (!sessionId) return [];
      const { data, error } = await supabase
        .from("query_messages")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as unknown as QueryMessage[];
    },
    enabled: !!sessionId,
  });
}

export function useCreateQuerySession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (documentId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non authentifié");
      const { data, error } = await supabase
        .from("query_sessions")
        .insert({ user_id: user.id, document_id: documentId })
        .select()
        .single();
      if (error) throw error;
      return data as QuerySession;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["query-sessions"] }),
    onError: (e) => toast.error(`Erreur : ${e.message}`),
  });
}

export function useDeleteQuerySession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("query_sessions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["query-sessions"] });
      toast.success("Analyse supprimée");
    },
    onError: (e) => toast.error(`Erreur : ${e.message}`),
  });
}

// ── STREAMING HOOK ────────────────────────────────────────────────────────────

export interface ExcelQueryStreamState {
  understanding: string;
  code: string;
  result: QueryResultPreview | null;
  isStreaming: boolean;
  error: string | null;
}

export function useStreamExcelQuery() {
  const qc = useQueryClient();
  const abortRef = useRef<AbortController | null>(null);

  const [state, setState] = useState<ExcelQueryStreamState>({
    understanding: "",
    code: "",
    result: null,
    isStreaming: false,
    error: null,
  });

  const send = useCallback(
    async (vars: { sessionId: string; question: string }) => {
      abortRef.current?.abort();
      const abort = new AbortController();
      abortRef.current = abort;

      setState({ understanding: "", code: "", result: null, isStreaming: true, error: null });

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("Non authentifié");

        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
        const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

        const response = await fetch(`${supabaseUrl}/functions/v1/query-excel`, {
          method: "POST",
          signal: abort.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
            apikey: anonKey,
          },
          body: JSON.stringify({ sessionId: vars.sessionId, question: vars.question }),
        });

        if (!response.ok || !response.body) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Erreur HTTP ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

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

            if (dataStr === "[DONE]") continue;

            if (eventType === "understanding") {
              try {
                const { text } = JSON.parse(dataStr);
                setState((s) => ({ ...s, understanding: text }));
              } catch { /* ignore */ }
              continue;
            }

            if (eventType === "code") {
              try {
                const { code } = JSON.parse(dataStr);
                setState((s) => ({ ...s, code }));
              } catch { /* ignore */ }
              continue;
            }

            if (eventType === "result") {
              try {
                const result = JSON.parse(dataStr) as QueryResultPreview;
                setState((s) => ({ ...s, result }));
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
          }
        }

        qc.invalidateQueries({ queryKey: ["query-messages", vars.sessionId] });
        qc.invalidateQueries({ queryKey: ["query-sessions"] });

        setState((s) => ({ ...s, isStreaming: false }));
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

export function useExportQueryResult() {
  return useMutation({
    mutationFn: async (vars: { sessionId: string; queryMessageId: string }) => {
      const { data, error } = await supabase.functions.invoke("query-excel-export", {
        body: { sessionId: vars.sessionId, queryMessageId: vars.queryMessageId },
      });
      if (error) throw error;
      return data as { publicUrl: string };
    },
    onSuccess: (data) => {
      window.open(data.publicUrl, "_blank");
    },
    onError: (e) => toast.error(`Erreur d'export : ${e.message}`),
  });
}
