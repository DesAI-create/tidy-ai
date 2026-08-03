import { motion } from "framer-motion";
import { Cpu, Info, LogOut } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const Settings = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    toast.success("Déconnexion réussie");
    navigate("/auth");
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="gradient-bg">
        <div className="max-w-4xl mx-auto px-4 pt-14 pb-16 text-center">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl md:text-4xl font-bold font-display text-primary-foreground mb-3"
          >
            Paramètres
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="text-primary-foreground/70 max-w-md mx-auto"
          >
            Configurez Tidy AI selon vos préférences.
          </motion.p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 -mt-8 space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="glass-card rounded-2xl p-5"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center shrink-0">
              <Cpu className="text-muted-foreground" size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Label htmlFor="local-ai" className="font-semibold text-foreground cursor-pointer">
                  IA locale
                </Label>
              </div>
              <p className="text-sm text-muted-foreground">
                Analysez vos documents directement sur votre appareil, sans envoyer de données au cloud.
              </p>
            </div>
            <Switch id="local-ai" disabled />
          </div>
          <div className="mt-3 ml-16 flex items-start gap-2 text-xs text-muted-foreground/70">
            <Info size={14} className="shrink-0 mt-0.5" />
            <span>Fonctionnalité à venir — nécessite un modèle d'IA compatible avec votre navigateur.</span>
          </div>
        </motion.div>

        {/* Account */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="glass-card rounded-2xl p-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-foreground">Compte</p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
            </div>
            <Button variant="outline" size="sm" onClick={handleSignOut} className="gap-2">
              <LogOut size={16} />
              Déconnexion
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Settings;
