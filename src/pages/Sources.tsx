import { motion } from "framer-motion";
import { Cloud, Mail, HardDrive, Smartphone, Database, FolderSync, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface Source {
  id: string;
  name: string;
  description: string;
  icon: typeof Cloud;
  status: "available" | "coming_soon";
  color: string;
}

const sources: Source[] = [
  {
    id: "google-drive",
    name: "Google Drive",
    description: "Synchronisez vos fichiers Google Drive pour une indexation automatique.",
    icon: Cloud,
    status: "coming_soon",
    color: "from-blue-500 to-blue-600",
  },
  {
    id: "gmail",
    name: "Gmail",
    description: "Indexez vos pièces jointes et emails importants automatiquement.",
    icon: Mail,
    status: "coming_soon",
    color: "from-red-400 to-red-500",
  },
  {
    id: "onedrive",
    name: "OneDrive",
    description: "Connectez votre espace OneDrive pour un accès unifié à vos documents.",
    icon: HardDrive,
    status: "coming_soon",
    color: "from-sky-500 to-indigo-500",
  },
  {
    id: "dropbox",
    name: "Dropbox",
    description: "Importez et synchronisez vos fichiers Dropbox en continu.",
    icon: FolderSync,
    status: "coming_soon",
    color: "from-blue-600 to-blue-700",
  },
  {
    id: "notion",
    name: "Notion",
    description: "Indexez vos pages et bases de données Notion pour les retrouver facilement.",
    icon: Database,
    status: "coming_soon",
    color: "from-gray-700 to-gray-900",
  },
  {
    id: "icloud",
    name: "iCloud Drive",
    description: "Accédez à vos fichiers iCloud directement depuis Tidy AI.",
    icon: Smartphone,
    status: "coming_soon",
    color: "from-gray-400 to-gray-500",
  },
];

const Sources = () => {
  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="gradient-bg">
        <div className="max-w-4xl mx-auto px-4 pt-14 pb-16 text-center">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl md:text-4xl font-bold font-display text-primary-foreground mb-3"
          >
            Sources
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="text-primary-foreground/70 max-w-md mx-auto"
          >
            Connectez vos espaces de stockage pour automatiser l'indexation de vos documents.
          </motion.p>
        </div>
      </div>

      {/* Sources Grid */}
      <div className="max-w-4xl mx-auto px-4 -mt-8 space-y-4">
        {sources.map((source, i) => (
          <motion.div
            key={source.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, duration: 0.4 }}
            className="glass-card rounded-2xl p-5 flex items-center gap-4"
          >
            <div
              className={`w-12 h-12 rounded-xl bg-gradient-to-br ${source.color} flex items-center justify-center shrink-0`}
            >
              <source.icon className="text-white" size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold text-foreground">{source.name}</h3>
                {source.status === "coming_soon" && (
                  <Badge variant="secondary" className="text-[10px] px-2 py-0">
                    Bientôt
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground line-clamp-1">
                {source.description}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={source.status === "coming_soon"}
              className="shrink-0 gap-1.5"
            >
              {source.status === "coming_soon" ? (
                <>
                  <Lock size={14} /> Bientôt
                </>
              ) : (
                "Connecter"
              )}
            </Button>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default Sources;
