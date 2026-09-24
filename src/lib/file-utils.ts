import { FileText, FileType2, FileSpreadsheet, Sheet, Image, AudioLines, Clapperboard, Presentation, File } from "lucide-react";

// `tile` = fond + couleur de la pastille d'icône (design system : une teinte douce par famille de fichier).
type FileKind = { icon: typeof FileText; label: string; tile: string };

const PDF = "bg-[#F6E3DE] text-[#9C3F2C]";
const WORD = "bg-[#DDEBF2] text-[#2F5A6E]";
const TEXT = "bg-[#E9EAEC] text-[#2E3338]";
const IMAGE = "bg-[#EAE3F1] text-[#5B4577]";
const SHEET = "bg-[#E9EDD2] text-[#4A5A12]";
const SLIDES = "bg-[#F6E6D6] text-[#8A4B16]";
const AUDIO = "bg-[#F4EBD6] text-[#7A5A16]";
const VIDEO = "bg-[#E4E7E2] text-[#3A4236]";

export const FILE_TYPE_CONFIG: Record<string, FileKind> = {
  "application/pdf": { icon: FileText, label: "PDF", tile: PDF },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { icon: FileType2, label: "DOCX", tile: WORD },
  "text/plain": { icon: FileText, label: "TXT", tile: TEXT },
  "text/markdown": { icon: FileText, label: "MD", tile: TEXT },
  "image/jpeg": { icon: Image, label: "JPG", tile: IMAGE },
  "image/png": { icon: Image, label: "PNG", tile: IMAGE },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { icon: FileSpreadsheet, label: "XLSX", tile: SHEET },
  "text/csv": { icon: Sheet, label: "CSV", tile: SHEET },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": { icon: Presentation, label: "PPTX", tile: SLIDES },
  "audio/mpeg": { icon: AudioLines, label: "MP3", tile: AUDIO },
  "audio/wav": { icon: AudioLines, label: "WAV", tile: AUDIO },
  "audio/x-wav": { icon: AudioLines, label: "WAV", tile: AUDIO },
  "audio/mp4": { icon: AudioLines, label: "M4A", tile: AUDIO },
  "audio/x-m4a": { icon: AudioLines, label: "M4A", tile: AUDIO },
  "audio/ogg": { icon: AudioLines, label: "OGG", tile: AUDIO },
  "audio/webm": { icon: AudioLines, label: "WEBM", tile: AUDIO },
  "video/mp4": { icon: Clapperboard, label: "MP4", tile: VIDEO },
  "video/webm": { icon: Clapperboard, label: "WEBM", tile: VIDEO },
  "video/quicktime": { icon: Clapperboard, label: "MOV", tile: VIDEO },
  "video/x-msvideo": { icon: Clapperboard, label: "AVI", tile: VIDEO },
  "video/x-matroska": { icon: Clapperboard, label: "MKV", tile: VIDEO },
};

export function getFileConfig(mimeType: string): FileKind {
  return FILE_TYPE_CONFIG[mimeType] || { icon: File, label: mimeType.split("/").pop()?.toUpperCase() || "FILE", tile: TEXT };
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
  juridique: "bg-[#E4EEF3] text-[#2F5A6E]",
  finance: "bg-[#EEF0D8] text-[#4A5A12]",
  personnel: "bg-[#F1E6EC] text-[#6B3551]",
  technique: "bg-[#E9EAEC] text-[#2E3338]",
  administratif: "bg-[#F4EEDD] text-[#6E5414]",
  autre: "bg-[#EEF0EC] text-[#4A5446]",
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category.toLowerCase()] || CATEGORY_COLORS.autre;
}
