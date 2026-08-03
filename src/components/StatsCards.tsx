import { FileText, HardDrive, Brain } from "lucide-react";
import { motion } from "framer-motion";
import { useStats } from "@/hooks/useDocuments";
import { formatFileSize } from "@/lib/file-utils";

export function StatsCards() {
  const { data: stats } = useStats();

  const cards = [
    {
      label: "Documents indexés",
      value: stats?.totalDocs ?? 0,
      icon: FileText,
    },
    {
      label: "Stockage utilisé",
      value: formatFileSize(stats?.totalSize ?? 0),
      icon: HardDrive,
    },
    {
      label: "Analysés par IA",
      value: stats?.analyzed ?? 0,
      icon: Brain,
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {cards.map((card, i) => (
        <motion.div
          key={card.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 + i * 0.1 }}
          className="glass-card rounded-2xl p-5"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl gradient-bg flex items-center justify-center shrink-0">
              <card.icon className="text-primary-foreground" size={20} />
            </div>
            <div>
              <p className="text-2xl font-bold font-display text-foreground">{card.value}</p>
              <p className="text-sm text-muted-foreground">{card.label}</p>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
