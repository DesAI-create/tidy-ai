import { motion } from "framer-motion";
import { ArrowLeft, Upload, Search, FolderOpen, Bot, Shield, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const steps = [
  {
    icon: Shield,
    title: "Créez votre compte",
    desc: "Inscrivez-vous avec votre email. Chaque utilisateur dispose de son espace personnel sécurisé.",
  },
  {
    icon: Upload,
    title: "Téléversez vos documents",
    desc: "Glissez-déposez vos fichiers (PDF, DOCX, TXT, images, Excel, CSV, PPTX…). Limite : 50 Mo par fichier.",
  },
  {
    icon: Bot,
    title: "Analyse automatique par l'IA",
    desc: "Tidy AI lit et analyse chaque document : résumé, mots-clés, catégorie et extraction d'entités (dates, montants, personnes).",
  },
  {
    icon: Search,
    title: "Recherchez intelligemment",
    desc: "Posez une question en langage naturel. L'IA cherche dans le contenu de vos documents et vous donne une réponse précise avec les sources.",
  },
  {
    icon: FolderOpen,
    title: "Gérez & filtrez",
    desc: "Retrouvez vos documents par catégorie, type de fichier ou date. Consultez les détails, téléchargez ou supprimez en un clic.",
  },
];

export default function Guide() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="gradient-bg">
        <div className="max-w-3xl mx-auto px-4 pt-12 pb-16 text-center">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-center gap-3 mb-4"
          >
            <Sparkles className="text-primary-foreground" size={28} />
            <h1 className="text-3xl md:text-4xl font-bold font-display text-primary-foreground">
              Bienvenue sur Tidy AI
            </h1>
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="text-primary-foreground/80 text-lg max-w-lg mx-auto"
          >
            Votre assistant intelligent de gestion documentaire
          </motion.p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 -mt-8 space-y-10">
        {/* Steps */}
        <div className="space-y-4">
          {steps.map((step, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 * i }}
              className="glass-card rounded-2xl p-5 flex gap-4 items-start"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <step.icon className="text-primary" size={20} />
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-1">
                  <span className="text-primary mr-2">{i + 1}.</span>
                  {step.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Supported formats */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="glass-card rounded-2xl p-6"
        >
          <h2 className="text-lg font-bold font-display text-foreground mb-3">Formats supportés</h2>
          <div className="flex flex-wrap gap-2">
            {["PDF", "DOCX", "TXT", "MD", "JPG", "PNG", "XLSX", "CSV", "PPTX", "MP3", "WAV", "M4A", "MP4", "MOV", "MKV"].map((f) => (
              <span
                key={f}
                className="px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary"
              >
                {f}
              </span>
            ))}
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-center pt-2"
        >
          <Button size="lg" onClick={() => navigate("/")} className="rounded-full px-8 gap-2">
            <Sparkles size={18} />
            Commencer maintenant
          </Button>
        </motion.div>
      </div>
    </div>
  );
}
