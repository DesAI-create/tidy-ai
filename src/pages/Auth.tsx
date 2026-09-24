import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, Mail, Lock, ArrowRight, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const Auth = () => {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Connexion réussie !");
        navigate("/");
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        toast.success("Inscription réussie ! Vérifiez votre email pour confirmer votre compte.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Une erreur est survenue");
    } finally {
      setLoading(false);
    }
  };

  const passwordTooShort = password.length > 0 && password.length < 6;

  return (
    <div className="relative flex min-h-screen items-center justify-center gap-[72px] overflow-hidden bg-[radial-gradient(55%_60%_at_18%_20%,hsl(var(--sky)/0.85),transparent_70%),radial-gradient(50%_55%_at_85%_85%,hsl(var(--olive-light)/0.55),transparent_70%),radial-gradient(40%_40%_at_70%_20%,rgba(255,255,255,0.8),transparent_70%)] bg-[#E9F0F1] px-4 py-10 dark:bg-background">
      <div className="hidden w-[460px] flex-col gap-7 lg:flex">
        <p className="text-pretty font-display text-[44px] leading-[1.12] tracking-[-0.015em]">
          Retrouvez l'<em className="text-olive-dark">information</em>, pas le fichier.
        </p>
        <p className="max-w-[380px] text-[15px] leading-normal text-foreground/70">
          Vos contrats, factures et rapports au même endroit : posez une question, Tidy AI répond en citant ses sources.
        </p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex w-full max-w-[440px] flex-col gap-[22px] rounded-[28px] bg-card/75 p-8 shadow-[0_1px_2px_rgba(18,18,18,0.04),0_40px_80px_-30px_rgba(51,63,15,0.3)] backdrop-blur-[28px] sm:p-10"
      >
        <div className="flex flex-col items-center gap-3.5 text-center">
          <div className="flex h-[52px] w-[52px] items-center justify-center rounded-[17px] bg-foreground text-olive-light dark:bg-olive-light dark:text-[#121212]">
            <Sparkles size={24} />
          </div>
          <h1 className="text-[34px] leading-none">
            Tidy <em className="text-olive">AI</em>
          </h1>
          <p className="text-[14.5px] text-sage">
            {isLogin ? "Connectez-vous à votre espace" : "Créez votre espace personnel"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-[22px]">
          <div className="flex flex-col gap-[7px]">
            <Label htmlFor="email" className="text-[13px] font-medium">Email</Label>
            <div className="relative">
              <Mail className="absolute left-[15px] top-1/2 -translate-y-1/2 text-sage" size={17} />
              <Input
                id="email"
                type="email"
                placeholder="votre@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 pl-11 text-[14.5px]"
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-[7px]">
            <Label htmlFor="password" className="text-[13px] font-medium">Mot de passe</Label>
            <div className="relative">
              <Lock className="absolute left-[15px] top-1/2 -translate-y-1/2 text-sage" size={17} />
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`h-12 pl-11 text-[14.5px] ${passwordTooShort ? "shadow-[0_0_0_1.5px_hsl(var(--destructive)),0_0_0_5px_hsl(var(--destructive)/0.14)]" : ""}`}
                minLength={6}
                required
              />
            </div>
            {passwordTooShort ? (
              <div className="flex items-center gap-1.5 text-[12.5px] text-[#A23F2A]">
                <CircleAlert size={14} />
                Le mot de passe doit contenir au moins 6 caractères.
              </div>
            ) : (
              <div className="text-[12.5px] text-sage">Minimum 6 caractères</div>
            )}
          </div>

          <Button type="submit" className="h-[50px] w-full gap-2 text-[15px]" disabled={loading}>
            {loading ? "Chargement…" : isLogin ? "Se connecter" : "S'inscrire"}
            {!loading && <ArrowRight size={16} />}
          </Button>
        </form>

        <div className="text-center text-[13.5px] text-sage">
          {isLogin ? "Pas encore de compte ?" : "Déjà un compte ?"}{" "}
          <button
            type="button"
            onClick={() => setIsLogin(!isLogin)}
            className="font-medium text-olive transition-colors hover:text-olive-dark"
          >
            {isLogin ? "S'inscrire" : "Se connecter"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default Auth;
