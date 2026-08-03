import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Document {
  id: string;
  filename: string;
  original_filename: string;
  file_type: string;
  file_size: number;
  file_path: string;
  upload_date: string;
  content_text: string;
  summary: string;
  keywords: string[];
  category: string;
  extracted_entities: {
    dates?: string[];
    persons?: string[];
    amounts?: string[];
  };
  processing_status: "pending" | "processing" | "completed" | "failed";
  error_message?: string;
  created_at: string;
  updated_at: string;
}

export function useDocuments() {
  return useQuery({
    queryKey: ["documents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .order("upload_date", { ascending: false });
      if (error) throw error;
      return data as Document[];
    },
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: ["documents", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Document | null;
    },
    enabled: !!id,
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non authentifié");

      const fileExt = file.name.split(".").pop();
      const uuid = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      const fileName = `${uuid}.${fileExt}`;

      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(fileName, file);
      if (uploadError) throw uploadError;

      // Create document record
      const { data, error } = await supabase
        .from("documents")
        .insert({
          filename: fileName,
          original_filename: file.name,
          file_type: file.type,
          file_size: file.size,
          file_path: fileName,
          processing_status: "pending",
          user_id: user.id,
        })
        .select()
        .single();
      if (error) throw error;

      // Trigger AI analysis
      try {
        await supabase.functions.invoke("analyze-document", {
          body: { documentId: data.id },
        });
      } catch (e) {
        console.error("AI analysis trigger failed:", e);
      }

      return data as Document;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast.success("Fichier téléversé avec succès !");
    },
    onError: (error) => {
      toast.error(`Erreur lors du téléversement : ${error.message}`);
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (doc: Document) => {
      // Delete from storage
      await supabase.storage.from("documents").remove([doc.file_path]);
      // Delete record
      const { error } = await supabase.from("documents").delete().eq("id", doc.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast.success("Document supprimé");
    },
    onError: (error) => {
      toast.error(`Erreur : ${error.message}`);
    },
  });
}

export function useSearchDocuments(query: string) {
  return useQuery({
    queryKey: ["search", query],
    queryFn: async () => {
      if (!query.trim()) return { results: [], answer: null, sources: [] };
      
      const { data, error } = await supabase.functions.invoke("search-documents", {
        body: { query },
      });
      if (error) throw error;
      return {
        results: (data.results || []) as (Document & { relevance_score: number })[],
        answer: (data.answer || null) as string | null,
        sources: (data.sources || []) as { index: number; filename: string; id: string }[],
      };
    },
    enabled: query.trim().length > 0,
  });
}

export function useStats() {
  return useQuery({
    queryKey: ["stats"],
    queryFn: async () => {
      const { data, error } = await supabase.from("documents").select("file_size, processing_status");
      if (error) throw error;
      const totalDocs = data.length;
      const totalSize = data.reduce((sum, d) => sum + (d.file_size || 0), 0);
      const analyzed = data.filter((d) => d.processing_status === "completed").length;
      return { totalDocs, totalSize, analyzed };
    },
  });
}
