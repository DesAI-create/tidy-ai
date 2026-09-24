import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[radial-gradient(40%_50%_at_30%_40%,hsl(var(--sky)/0.6),transparent_70%),radial-gradient(40%_50%_at_70%_65%,hsl(var(--olive-light)/0.35),transparent_70%)] bg-background px-4 text-center">
      <div className="font-display text-[120px] leading-[0.9] tracking-[-0.04em] md:text-[240px]">
        4<em className="text-olive">0</em>4
      </div>
      <h1 className="text-[34px]">Page introuvable</h1>
      <p className="text-[15px] text-sage">Cette page n'existe pas ou a été déplacée.</p>
      <Button asChild size="lg" className="mt-2.5 h-[50px] px-[26px] text-[15px]">
        <Link to="/">
          <ArrowLeft size={16} /> Retour à l'accueil
        </Link>
      </Button>
    </div>
  );
};

export default NotFound;
