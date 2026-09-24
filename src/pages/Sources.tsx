import { motion } from "framer-motion";
import { HardDrive, Mail, Cloud, Package, NotebookText, CloudSun, Lock, Plug, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/layout/Page";

interface Source {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  status: "available" | "coming_soon";
  tile: string;
}

const sources: Source[] = [
  {
    id: "google-drive",
    name: "Google Drive",
    description: "Synchronisez vos fichiers Google Drive pour une indexation automatique.",
    icon: HardDrive,
    status: "coming_soon",
    tile: "bg-[#E4EEF3] text-[#2F5A6E]",
  },
  {
    id: "gmail",
    name: "Gmail",
    description: "Indexez vos pièces jointes et emails importants automatiquement.",
    icon: Mail,
    status: "coming_soon",
    tile: "bg-[#F6E3DE] text-[#9C3F2C]",
  },
  {
    id: "onedrive",
    name: "OneDrive",
    description: "Connectez votre espace OneDrive pour un accès unifié à vos documents.",
    icon: Cloud,
    status: "coming_soon",
    tile: "bg-[#E4EEF3] text-[#2F5A6E]",
  },
  {
    id: "dropbox",
    name: "Dropbox",
    description: "Importez et synchronisez vos fichiers Dropbox en continu.",
    icon: Package,
    status: "coming_soon",
    tile: "bg-[#E6ECF6] text-[#34508A]",
  },
  {
    id: "notion",
    name: "Notion",
    description: "Indexez vos pages et bases de données Notion pour les retrouver facilement.",
    icon: NotebookText,
    status: "coming_soon",
    tile: "bg-[#EDEDEA] text-[#2E3338]",
  },
  {
    id: "icloud",
    name: "iCloud Drive",
    description: "Accédez à vos fichiers iCloud directement depuis Tidy AI.",
    icon: CloudSun,
    status: "coming_soon",
    tile: "bg-[#EEF0D8] text-[#4A5A12]",
  },
];

const Sources = () => {
  return (
    <Page wide className="max-w-[980px]">
      <PageHeader
        title="Sources"
        subtitle="Connectez vos espaces de stockage pour automatiser l'indexation de vos documents."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {sources.map((source, i) => {
          const soon = source.status === "coming_soon";
          return (
            <motion.div
              key={source.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, duration: 0.4 }}
              className="surface flex flex-col gap-4 p-[22px]"
            >
              <div className="flex items-start gap-3.5">
                <div className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[17px] ${source.tile}`}>
                  <source.icon size={22} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-sans text-base font-medium tracking-normal">{source.name}</h3>
                  <p className="mt-1 text-[13.5px] leading-[1.45] text-sage">{source.description}</p>
                </div>
                {soon && (
                  <span className="rounded-full bg-sky/35 px-2.5 py-1 text-[11.5px] font-medium text-[#2F5A6E] dark:text-sky">
                    Bientôt
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <Button variant={soon ? "secondary" : "default"} disabled={soon} className="h-10 px-[18px] text-[13.5px]">
                  {soon ? (
                    <>
                      <Lock size={14} /> Bientôt
                    </>
                  ) : (
                    <>
                      <Plug size={14} /> Connecter
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </Page>
  );
};

export default Sources;
