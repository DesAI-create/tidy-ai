import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, Check, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ACCEPTED_FILE_TYPES, MAX_FILE_SIZE } from "@/lib/file-utils";
import { useUploadDocument } from "@/hooks/useDocuments";
import { Progress } from "@/components/ui/progress";

export function UploadZone() {
  const uploadMutation = useUploadDocument();
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "success" | "error">("idle");

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      for (const file of acceptedFiles) {
        if (file.size > MAX_FILE_SIZE) {
          continue;
        }
        setUploadState("uploading");
        setUploadProgress(0);

        const interval = setInterval(() => {
          setUploadProgress((p) => Math.min(p + 15, 90));
        }, 200);

        try {
          await uploadMutation.mutateAsync(file);
          clearInterval(interval);
          setUploadProgress(100);
          setUploadState("success");
          setTimeout(() => {
            setUploadState("idle");
            setUploadProgress(0);
          }, 2000);
        } catch {
          clearInterval(interval);
          setUploadState("error");
          setTimeout(() => {
            setUploadState("idle");
            setUploadProgress(0);
          }, 3000);
        }
      }
    },
    [uploadMutation]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_FILE_TYPES,
    maxSize: MAX_FILE_SIZE,
    multiple: false,
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
    >
      <div
        {...getRootProps()}
        className={`glass-card-hover rounded-2xl p-8 text-center cursor-pointer transition-all duration-300 border-2 border-dashed ${
          isDragActive
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/40"
        }`}
      >
        <input {...getInputProps()} />
        <AnimatePresence mode="wait">
          {uploadState === "idle" && (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="w-14 h-14 rounded-2xl gradient-bg flex items-center justify-center mx-auto mb-4">
                <Upload className="text-primary-foreground" size={24} />
              </div>
              <p className="text-foreground font-medium text-lg mb-1">
                {isDragActive ? "Déposez votre fichier ici" : "Glissez-déposez un fichier"}
              </p>
              <p className="text-muted-foreground text-sm">
                PDF, DOCX, TXT, Images, Excel, PPTX, Audio, Vidéo — Max 50 Mo
              </p>
            </motion.div>
          )}
          {uploadState === "uploading" && (
            <motion.div key="uploading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="w-14 h-14 rounded-2xl gradient-bg flex items-center justify-center mx-auto mb-4 animate-pulse-soft">
                <Upload className="text-primary-foreground" size={24} />
              </div>
              <p className="text-foreground font-medium mb-3">Téléversement en cours...</p>
              <Progress value={uploadProgress} className="max-w-xs mx-auto h-2" />
            </motion.div>
          )}
          {uploadState === "success" && (
            <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <div className="w-14 h-14 rounded-2xl bg-success flex items-center justify-center mx-auto mb-4">
                <Check className="text-success-foreground" size={24} />
              </div>
              <p className="text-success font-medium">Fichier analysé avec succès !</p>
            </motion.div>
          )}
          {uploadState === "error" && (
            <motion.div key="error" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <div className="w-14 h-14 rounded-2xl bg-destructive flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="text-destructive-foreground" size={24} />
              </div>
              <p className="text-destructive font-medium">Erreur lors du téléversement</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
