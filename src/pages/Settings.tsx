import { motion } from "framer-motion";
import { Cpu, Info, LogOut, Moon, Sun, SunMoon } from "lucide-react";
import { useTheme } from "next-themes";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/layout/Page";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const Settings = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  // Bascule de thème en fondu : la classe n'existe que le temps de la transition
  const switchTheme = (next: "light" | "dark") => {
    const root = document.documentElement;
    root.classList.add("theme-fade");
    setTheme(next);
    window.setTimeout(() => root.classList.remove("theme-fade"), 500);
  };

  const handleSignOut = async () => {
    await signOut();
    toast.success("Déconnexion réussie");
    navigate("/auth");
  };

  const email = user?.email ?? "";
  const initials = email.slice(0, 2).toUpperCase();

  const themeBtn = (active: boolean) =>
    cn(
      "flex h-[38px] items-center gap-[7px] rounded-full px-4 text-[13.5px] font-medium transition-all",
      active ? "bg-card text-foreground shadow-[0_4px_12px_-6px_rgba(18,18,18,0.3)]" : "text-sage",
    );

  return (
    <Page>
      <PageHeader title="Paramètres" subtitle="Configurez Tidy AI selon vos préférences." />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="surface flex flex-col gap-4 p-6"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEF0D8] text-[#4A5A12] dark:bg-secondary dark:text-olive-light">
            <Cpu size={21} />
          </div>
          <div className="flex-1">
            <Label htmlFor="local-ai" className="cursor-pointer font-display text-[22px] font-normal">
              IA locale
            </Label>
            <p className="mt-1 max-w-[460px] text-sm leading-normal text-sage">
              Analysez vos documents directement sur votre appareil, sans envoyer de données au cloud.
            </p>
          </div>
          <Switch id="local-ai" disabled />
        </div>
        <div className="flex items-center gap-2 rounded-[14px] bg-sky/20 px-3.5 py-2.5 text-[13px] text-[#2F4C5A] dark:text-sky">
          <Info size={15} className="shrink-0" />
          Fonctionnalité à venir — nécessite un modèle d'IA compatible avec votre navigateur.
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.08 }}
        className="surface flex flex-wrap items-center gap-4 p-6"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E4EEF3] text-[#2F5A6E] dark:bg-secondary dark:text-sky">
          <SunMoon size={21} />
        </div>
        <div className="min-w-[180px] flex-1">
          <div className="font-display text-[22px]">Apparence</div>
          <div className="mt-1 text-sm text-sage">Choisissez le thème de l'interface.</div>
        </div>
        <div className="flex rounded-full bg-tint p-1">
          <button type="button" className={themeBtn(theme !== "dark")} onClick={() => switchTheme("light")}>
            <Sun size={15} /> Clair
          </button>
          <button type="button" className={themeBtn(theme === "dark")} onClick={() => switchTheme("dark")}>
            <Moon size={15} /> Sombre
          </button>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.16 }}
        className="surface flex flex-wrap items-center gap-4 p-6"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky to-olive-light text-[15px] font-semibold text-[#333F0F]">
          {initials}
        </div>
        <div className="min-w-[180px] flex-1">
          <div className="font-display text-[22px]">Compte</div>
          <div className="mt-1 break-all text-sm text-sage">{email}</div>
        </div>
        <Button variant="danger" onClick={handleSignOut} className="h-[42px] gap-2 px-[18px]">
          <LogOut size={16} />
          Déconnexion
        </Button>
      </motion.div>
    </Page>
  );
};

export default Settings;
