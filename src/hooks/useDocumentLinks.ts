import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface DocumentLink {
  id: string;
  source_document_id: string;
  target_document_id: string;
  relation_label: string;
  created_at: string;
}

export interface LinkedDocument {
  id: string;
  original_filename: string;
  category: string | null;
  summary: string | null;
}

export function useDocumentLinks(documentId: string | undefined) {
  return useQuery({
    queryKey: ["document-links", documentId],
    queryFn: async () => {
      if (!documentId) return [];
      // Bidirectional: any link where doc is source or target
      const { data, error } = await supabase
        .from("document_links")
        .select("id, source_document_id, target_document_id, relation_label, created_at")
        .or(`source_document_id.eq.${documentId},target_document_id.eq.${documentId}`);
      if (error) throw error;
      const links = (data || []) as DocumentLink[];
      const otherIds = links.map((l) =>
        l.source_document_id === documentId ? l.target_document_id : l.source_document_id
      );
      if (otherIds.length === 0) return [] as (DocumentLink & { other: LinkedDocument })[];
      const { data: docs } = await supabase
        .from("documents")
        .select("id, original_filename, category, summary")
        .in("id", otherIds);
      const map = new Map((docs || []).map((d: LinkedDocument) => [d.id, d]));
      return links
        .map((l) => {
          const otherId = l.source_document_id === documentId ? l.target_document_id : l.source_document_id;
          const other = map.get(otherId);
          return other ? { ...l, other: other as LinkedDocument } : null;
        })
        .filter(Boolean) as (DocumentLink & { other: LinkedDocument })[];
    },
    enabled: !!documentId,
  });
}

export function useCreateDocumentLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { sourceId: string; targetId: string; label?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non authentifié");
      const { error } = await supabase.from("document_links").insert({
        user_id: user.id,
        source_document_id: vars.sourceId,
        target_document_id: vars.targetId,
        relation_label: vars.label ?? "",
      });
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["document-links", vars.sourceId] });
      qc.invalidateQueries({ queryKey: ["document-links", vars.targetId] });
      toast.success("Documents liés");
    },
    onError: (e: Error) => toast.error(`Erreur : ${e.message}`),
  });
}

export function useDeleteDocumentLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("document_links").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["document-links"] });
      toast.success("Lien supprimé");
    },
  });
}
