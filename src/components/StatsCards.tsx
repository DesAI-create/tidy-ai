import { Files, HardDrive, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useStats } from "@/hooks/useDocuments";
import { formatFileSize } from "@/lib/file-utils";

export function StatsCards() {
  const { data: stats } = useStats();

  const totalDocs = stats?.totalDocs ?? 0;
  const analyzed = stats?.analyzed ?? 0;
  const [sizeValue, sizeUnit] = formatFileSize(stats?.totalSize ?? 0).split(" ");
  const analyzedPct = totalDocs > 0 ? Math.round((analyzed / totalDocs) * 100) : 0;

  const cards = [
    { label: "Documents indexés", value: String(totalDocs), unit: "", note: "", icon: Files, tint: "bg-[#E4EEF3]" },
    { label: "Stockage utilisé", value: sizeValue, unit: sizeUnit, note: "", icon: HardDrive, tint: "bg-[#EEF0D8]" },
    {
      label: "Analysés par IA",
      value: String(analyzedPct),
      unit: "%",
      note: totalDocs > 0 ? `${analyzed} sur ${totalDocs}` : "",
      icon: Sparkles,
      tint: "bg-[#E6E8C4]",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
      {cards.map((card, i) => (
        <motion.div
          key={card.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 + i * 0.08 }}
          className="surface flex flex-col gap-3.5 px-[26px] py-6"
        >
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] text-sage">{card.label}</span>
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-olive-dark ${card.tint} dark:bg-secondary`}>
              <card.icon size={16} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-[52px] leading-none tracking-[-0.02em]">{card.value}</span>
            {card.unit && <span className="text-sm text-sage">{card.unit}</span>}
          </div>
          {card.note && <div className="text-[12.5px] text-olive-dark">{card.note}</div>}
        </motion.div>
      ))}
    </div>
  );
}
