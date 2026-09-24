import { Suspense, useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Loader2, Menu, X } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { MOBILE_TABS } from "./nav";
import { Logo, NavSections, Sidebar, UserCard } from "./Sidebar";

function MobileTopBar() {
  const { user } = useAuth();
  const initials = (user?.email ?? "").slice(0, 2).toUpperCase();
  return (
    <div className="flex items-center justify-between px-4 pb-1 pt-4 lg:hidden">
      <Logo />
      <div className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-gradient-to-br from-sky to-olive-light text-xs font-semibold text-[#333F0F]">
        {initials}
      </div>
    </div>
  );
}

function MobileNav() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const inChat = pathname.startsWith("/chat/") || pathname.startsWith("/query-excel/");

  return (
    <>
      <nav
        className={cn(
          "fixed inset-x-3.5 bottom-5 z-40 flex h-[66px] items-center justify-around rounded-full bg-[hsl(var(--card)/0.85)] px-2 shadow-[0_20px_40px_-16px_rgba(18,18,18,0.35)] backdrop-blur-xl lg:hidden",
          inChat && "hidden",
        )}
      >
        {MOBILE_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              cn(
                "flex h-[50px] min-w-[50px] items-center justify-center gap-[7px] rounded-full text-[13px] font-medium",
                isActive ? "bg-foreground px-4 text-background dark:bg-olive-light dark:text-[#121212]" : "text-foreground/70",
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={19} />
                {isActive && label}
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ouvrir le menu"
          className="flex h-[50px] min-w-[50px] items-center justify-center rounded-full text-foreground/70"
        >
          <Menu size={19} />
        </button>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="flex w-[300px] flex-col gap-[18px] rounded-r-[32px] border-0 bg-card/95 px-4 pb-5 pt-14 backdrop-blur-xl [&>button]:hidden"
        >
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navigation principale</SheetDescription>
          <div className="flex items-center justify-between px-2">
            <Logo />
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer le menu" className="text-sage">
              <X size={18} />
            </button>
          </div>
          <NavSections large indicatorId="nav-active-mobile" onNavigate={() => setOpen(false)} />
          <UserCard onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}

// Coque commune des pages connectées : sidebar flottante à gauche (bureau), barre pilule en bas (mobile).
// Chaque page gère son propre remplissage ; le conteneur défile sur bureau pour que la sidebar reste fixe.
const COLLAPSED_KEY = "tidy-sidebar-collapsed";

function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // stockage indisponible : l'état reste valable pour la session
      }
      return next;
    });
  }, []);

  // Ctrl/⌘ + B, comme dans la plupart des éditeurs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return { collapsed, toggle };
}

export function AppShell() {
  const { collapsed, toggle } = useSidebarCollapsed();
  // Clé = première section de l'URL : /chat/abc -> /chat/def ne rejoue pas l'entrée de page.
  const { pathname } = useLocation();
  const section = pathname.split("/")[1] || "home";
  // Chat / Analyse / Graphe occupent toute la hauteur et défilent en interne ; les autres pages défilent avec la colonne.
  const fullHeight = ["chat", "query-excel", "graph"].includes(section);

  return (
    <div
      data-sidebar={collapsed ? "collapsed" : "expanded"}
      className="app-ambient group/shell flex min-h-screen gap-5 lg:h-screen lg:overflow-hidden lg:p-5"
    >
      <div className="hidden shrink-0 lg:block">
        <Sidebar collapsed={collapsed} onToggle={toggle} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col pb-28 lg:overflow-y-auto lg:pb-0">
        <MobileTopBar />
        {/* Suspense local : la sidebar reste montée pendant le chargement d'une page (et son indicateur peut glisser) */}
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center py-24">
              <Loader2 className="animate-spin text-sage" size={26} />
            </div>
          }
        >
          {/* Le conteneur ne fait que fondre (jamais de translation : sa propre position ferait déborder la colonne) ;
              le glissement vertical est porté par l'enfant, clippé par le conteneur. */}
          <motion.div
            key={section}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className={cn("flex flex-col", fullHeight ? "min-h-0 flex-1 overflow-hidden" : "min-h-full shrink-0 overflow-y-clip")}
          >
            <motion.div
              key={`${section}-inner`}
              initial={{ y: 10 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              // Pages de contenu : hauteur naturelle (la colonne défile). Pages plein écran : hauteur imposée.
              className={cn("flex flex-1 flex-col", fullHeight && "min-h-0")}
            >
              <Outlet />
            </motion.div>
          </motion.div>
        </Suspense>
      </div>
      <MobileNav />
    </div>
  );
}
