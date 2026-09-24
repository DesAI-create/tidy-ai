import { motion } from "framer-motion";
import { ArrowRight, Sliders, Sparkles, Search, Upload, UserPlus, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/Sidebar";
import { useAuth } from "@/hooks/useAuth";

interface Step {
  n: string;
  icon: LucideIcon;
  tint: string;
  title: string;
  desc: string;
}

const steps: Step[] = [
  {
    n: "01",
    icon: UserPlus,
    tint: "bg-[#E4EEF3]",
    title: "Créez votre compte",
    desc: "Un email et un mot de passe suffisent pour ouvrir votre espace personnel sécurisé.",
  },
  {
    n: "02",
    icon: Upload,
    tint: "bg-[#EEF0D8]",
    title: "Téléversez vos documents",
    desc: "Glissez-déposez vos fichiers (PDF, DOCX, TXT, images, Excel, CSV, PPTX…). Limite : 50 Mo par fichier.",
  },
  {
    n: "03",
    icon: Sparkles,
    tint: "bg-[#E6E8C4]",
    title: "Analyse automatique par l'IA",
    desc: "Résumé, mots-clés, catégorie et extraction d'entités (dates, montants, personnes) pour chaque document.",
  },
  {
    n: "04",
    icon: Search,
    tint: "bg-[#E4EEF3]",
    title: "Recherchez intelligemment",
    desc: "Posez une question en langage naturel : Tidy AI répond avec précision en citant ses sources.",
  },
  {
    n: "05",
    icon: Sliders,
    tint: "bg-[#EEF0D8]",
    title: "Gérez & filtrez",
    desc: "Retrouvez vos documents par catégorie, type ou date, téléchargez-les ou supprimez-les en un clic.",
  },
];

const FORMATS: { label: string; tone: string }[] = [
  ...["PDF", "DOCX", "TXT", "MD"].map((label) => ({ label, tone: "bg-[#E4EEF3] text-[#2F5A6E]" })),
  ...["JPG", "PNG"].map((label) => ({ label, tone: "bg-[#EAE3F1] text-[#5B4577]" })),
  ...["XLSX", "CSV", "PPTX"].map((label) => ({ label, tone: "bg-[#E9EDD2] text-[#4A5A12]" })),
  ...["MP3", "WAV", "M4A", "MP4", "MOV", "MKV"].map((label) => ({ label, tone: "bg-[#F4EBD6] text-[#7A5A16]" })),
];

export default function Guide() {
  const { user } = useAuth();
  const start = user ? "/" : "/auth";

  return (
    <div className="app-ambient min-h-screen">
      <div className="mx-auto flex max-w-[1296px] flex-col gap-7 px-4 pb-16 pt-7 md:px-8">
        <div className="flex items-center justify-between">
          <Logo />
          <Link to={start} className="text-sm font-medium hover:text-olive">
            {user ? "Ouvrir l'application" : "Se connecter"}
          </Link>
        </div>

        <motion.section
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="aurora flex flex-col items-center gap-3.5 rounded-[36px] px-6 py-16 text-center md:px-16 md:py-20"
        >
          <h1 className="text-[44px] leading-none tracking-[-0.025em] md:text-[72px]">
            Bienvenue sur <em className="text-olive-dark dark:text-olive-light">Tidy AI</em>
          </h1>
          <p className="text-lg text-foreground/70">Votre assistant intelligent de gestion documentaire</p>
        </motion.section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((step, i) => (
            <motion.div
              key={step.n}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * i }}
              className="surface flex flex-col gap-3.5 px-[22px] py-6"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-[40px] leading-none text-olive">{step.n}</span>
                <span className={`flex h-[42px] w-[42px] items-center justify-center rounded-[14px] text-olive-dark ${step.tint} dark:bg-secondary`}>
                  <step.icon size={18} />
                </span>
              </div>
              <h3 className="font-sans text-base font-medium tracking-normal">{step.title}</h3>
              <p className="text-pretty text-[13.5px] leading-[1.55] text-sage">{step.desc}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="surface flex flex-col gap-5 rounded-[28px] px-8 py-7 md:flex-row md:items-center md:gap-8"
        >
          <div className="w-[220px] shrink-0">
            <h2 className="text-[28px]">Formats supportés</h2>
            <div className="mt-1.5 text-[13.5px] text-sage">Jusqu'à 50 Mo par fichier</div>
          </div>
          <div className="flex flex-1 flex-wrap gap-2">
            {FORMATS.map((f) => (
              <span key={f.label} className={`rounded-full px-3 py-1.5 font-mono text-[12.5px] font-medium ${f.tone}`}>
                {f.label}
              </span>
            ))}
          </div>
        </motion.div>

        <div className="flex justify-center pt-2">
          <Button asChild size="lg" className="h-14 px-8 text-base shadow-[0_18px_36px_-16px_rgba(18,18,18,0.6)]">
            <Link to={start}>
              Commencer maintenant <ArrowRight size={17} />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
