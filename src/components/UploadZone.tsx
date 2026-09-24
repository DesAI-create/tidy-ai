import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { ArrowDownToLine, Check, CloudUpload, FileX, LoaderCircle, RotateCcw, Upload, type LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import { ACCEPTED_FILE_TYPES, MAX_FILE_SIZE } from "@/lib/file-utils";
import { useUploadDocument } from "@/hooks/useDocuments";
import { cn } from "@/lib/utils";

type UploadState = "idle" | "uploading" | "success" | "error";

export function UploadZone() {
  const uploadMutation = useUploadDocument();
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [fileName, setFileName] = useState("");

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      for (const file of acceptedFiles) {
        if (file.size > MAX_FILE_SIZE) {
          continue;
        }
        setFileName(file.name);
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

  const view = uploadState === "idle" && isDragActive ? "drag" : uploadState;

  const skin: Record<string, { box: string; tile: string; icon: LucideIcon }> = {
    idle: {
      box: "border-[1.5px] border-dashed border-olive/45 bg-card/70 hover:border-olive",
      tile: "bg-[#F2F5EC] text-olive dark:bg-secondary",
      icon: CloudUpload,
    },
    drag: {
      box: "border-[1.5px] border-dashed border-olive bg-gradient-to-br from-sky/45 to-olive-light/35 shadow-[0_20px_40px_-20px_rgba(51,63,15,0.35)]",
      tile: "bg-foreground text-olive-light",
      icon: ArrowDownToLine,
    },
    uploading: { box: "border-[1.5px] border-transparent bg-card shadow-card", tile: "bg-[#EEF4F7] text-[#2F5A6E]", icon: LoaderCircle },
    success: { box: "border-[1.5px] border-olive-dark/25 bg-card", tile: "bg-olive-dark text-olive-light", icon: Check },
    error: { box: "border-[1.5px] border-destructive/40 bg-destructive/5", tile: "bg-destructive/10 text-[#A23F2A]", icon: FileX },
  };
  const s = skin[view];
  const Icon = s.icon;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 }}>
      <div
        {...getRootProps()}
        className={cn(
          "flex cursor-pointer items-center gap-5 rounded-[26px] px-6 py-[22px] transition-all duration-300",
          s.box,
        )}
      >
        <input {...getInputProps()} />
        <div className={cn("flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[18px]", s.tile)}>
          <Icon size={22} className={view === "uploading" ? "animate-spin" : undefined} />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {(view === "idle" || view === "drag") && (
            <>
              <div className="text-[15.5px] font-medium">{view === "drag" ? "Relâchez pour téléverser" : "Glissez-déposez un fichier"}</div>
              <div className="text-[13px] text-sage">PDF, DOCX, TXT, Images, Excel, PPTX, Audio, Vidéo — Max 50 Mo</div>
            </>
          )}
          {view === "uploading" && (
            <>
              <div className="truncate text-[15.5px] font-medium">{fileName || "Téléversement en cours..."}</div>
              <div className="flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EEF1E6] dark:bg-secondary">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky via-olive-light to-olive transition-[width] duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <span className="text-[12.5px] tabular-nums text-sage">{uploadProgress} %</span>
              </div>
            </>
          )}
          {view === "success" && (
            <>
              <div className="text-[15.5px] font-medium">Fichier analysé avec succès !</div>
              <div className="truncate text-[13px] text-olive-dark">{fileName}</div>
            </>
          )}
          {view === "error" && (
            <>
              <div className="text-[15.5px] font-medium text-[#A23F2A]">Erreur lors du téléversement</div>
              <div className="text-[13px] text-sage">{fileName} — vérifiez le format (max 50 Mo) puis réessayez.</div>
            </>
          )}
        </div>

        {view === "idle" && (
          <span className="flex h-[42px] shrink-0 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background dark:bg-olive-light dark:text-[#121212]">
            <Upload size={16} />
            Parcourir
          </span>
        )}
        {view === "error" && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setUploadState("idle");
            }}
            className="flex h-[42px] shrink-0 items-center gap-2 rounded-full bg-card px-5 text-sm font-medium shadow-[0_6px_16px_-10px_rgba(18,18,18,0.35)]"
          >
            <RotateCcw size={15} />
            Réessayer
          </button>
        )}
      </div>
    </motion.div>
  );
}
