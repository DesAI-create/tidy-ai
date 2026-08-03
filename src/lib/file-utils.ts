import { FileText, Image, Table, Presentation, File, Music, Video } from "lucide-react";

export const FILE_TYPE_CONFIG: Record<string, { icon: typeof FileText; label: string; color: string }> = {
  "application/pdf": { icon: FileText, label: "PDF", color: "text-destructive" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { icon: FileText, label: "DOCX", color: "text-primary" },
  "text/plain": { icon: FileText, label: "TXT", color: "text-muted-foreground" },
  "text/markdown": { icon: FileText, label: "MD", color: "text-muted-foreground" },
  "image/jpeg": { icon: Image, label: "JPG", color: "text-success" },
  "image/png": { icon: Image, label: "PNG", color: "text-success" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { icon: Table, label: "XLSX", color: "text-success" },
  "text/csv": { icon: Table, label: "CSV", color: "text-success" },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": { icon: Presentation, label: "PPTX", color: "text-warning" },
  "audio/mpeg": { icon: Music, label: "MP3", color: "text-primary" },
  "audio/wav": { icon: Music, label: "WAV", color: "text-primary" },
  "audio/x-wav": { icon: Music, label: "WAV", color: "text-primary" },
  "audio/mp4": { icon: Music, label: "M4A", color: "text-primary" },
  "audio/x-m4a": { icon: Music, label: "M4A", color: "text-primary" },
  "audio/ogg": { icon: Music, label: "OGG", color: "text-primary" },
  "audio/webm": { icon: Music, label: "WEBM", color: "text-primary" },
  "video/mp4": { icon: Video, label: "MP4", color: "text-warning" },
  "video/webm": { icon: Video, label: "WEBM", color: "text-warning" },
  "video/quicktime": { icon: Video, label: "MOV", color: "text-warning" },
  "video/x-msvideo": { icon: Video, label: "AVI", color: "text-warning" },
  "video/x-matroska": { icon: Video, label: "MKV", color: "text-warning" },
};

export function getFileConfig(mimeType: string) {
  return FILE_TYPE_CONFIG[mimeType] || { icon: File, label: mimeType.split("/").pop()?.toUpperCase() || "FILE", color: "text-muted-foreground" };
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export const ACCEPTED_FILE_TYPES = {
  "application/pdf": [".pdf"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "text/plain": [".txt"],
  "text/markdown": [".md"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "text/csv": [".csv"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/x-wav": [".wav"],
  "audio/mp4": [".m4a"],
  "audio/x-m4a": [".m4a"],
  "audio/ogg": [".ogg"],
  "audio/webm": [".weba"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
  "video/quicktime": [".mov"],
  "video/x-msvideo": [".avi"],
  "video/x-matroska": [".mkv"],
};

export const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export const CATEGORY_COLORS: Record<string, string> = {
  juridique: "bg-primary/10 text-primary",
  finance: "bg-success/10 text-success",
  personnel: "bg-accent/10 text-accent",
  technique: "bg-warning/10 text-warning",
  administratif: "bg-destructive/10 text-destructive",
  autre: "bg-muted text-muted-foreground",
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category.toLowerCase()] || CATEGORY_COLORS.autre;
}
