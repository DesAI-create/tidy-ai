import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface FullDocumentLink {
  id: string;
  source_document_id: string;
  target_document_id: string;
  relation_label: string;
  created_at: string;
}

export function useAllDocumentLinks() {
  return useQuery({
    queryKey: ["all-document-links"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("document_links")
        .select("id, source_document_id, target_document_id, relation_label, created_at");
      if (error) throw error;
      return (data || []) as FullDocumentLink[];
    },
  });
}
