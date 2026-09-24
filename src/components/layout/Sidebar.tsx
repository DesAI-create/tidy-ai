import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronsUpDown, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NAV_SECTIONS } from "./nav";

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl bg-foreground text-olive-light dark:bg-olive-light dark:text-background">
        <Sparkles size={17} />
      </div>
      <span
        className={cn(
          "overflow-hidden whitespace-nowrap font-display text-[23px] leading-none tracking-tight transition-[opacity,max-width] duration-300 ease-out",
          compact ? "max-w-0 opacity-0" : "max-w-[140px] opacity-100",
        )}
      >
        Tidy <em className="text-olive">AI</em>
      </span>
    </div>
  );
}

export function UserCard({ onNavigate, collapsed }: { onNavigate?: () => void; collapsed?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const email = user?.email ?? "";
  const name = email.split("@")[0] || "Compte";
  const initials = name.slice(0, 2).toUpperCase();

  const button = (
    <button
      type="button"
      onClick={() => {
        navigate("/settings");
        onNavigate?.();
      }}
      aria-label="Compte"
      className={cn(
        "mt-auto flex items-center gap-2.5 bg-card text-left shadow-[0_10px_24px_-14px_rgba(51,63,15,0.25)] transition-shadow hover:shadow-card-hover",
        collapsed ? "mx-auto h-11 w-11 justify-center gap-0 rounded-xl p-0" : "w-full rounded-2xl p-2.5",
      )}
    >
      <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky to-olive-light text-[13px] font-semibold text-[#333F0F]">
        {initials}
      </div>
      <div
        className={cn(
          "flex min-w-0 items-center gap-2.5 overflow-hidden transition-[opacity,max-width] duration-300 ease-out",
          collapsed ? "max-w-0 opacity-0" : "max-w-[200px] flex-1 opacity-100",
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium capitalize">{name}</div>
          <div className="truncate text-[11.5px] text-sage">{email}</div>
        </div>
        <ChevronsUpDown size={15} className="shrink-0 text-sage" />
      </div>
    </button>
  );

  if (!collapsed) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right">{email || "Compte"}</TooltipContent>
    </Tooltip>
  );
}

function isActivePath(pathname: string, to: string) {
  return to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
}

export function NavSections({
  onNavigate,
  large,
  collapsed,
  indicatorId = "nav-active",
}: {
  onNavigate?: () => void;
  large?: boolean;
  collapsed?: boolean;
  // Identifiant du pavé actif partagé : deux barres montées en même temps doivent en avoir des différents.
  indicatorId?: string;
}) {
  const { pathname } = useLocation();
  return (
    <>
      {NAV_SECTIONS.map((section, index) => (
        <div key={section.label} className={cn("flex flex-col gap-1", collapsed && "items-center")}>
          <div
            className={cn(
              "overflow-hidden whitespace-nowrap px-3.5 text-[10.5px] font-medium uppercase tracking-[0.12em] text-sage transition-[opacity,max-height,padding] duration-300 ease-out",
              collapsed ? "max-h-0 pb-0 opacity-0" : "max-h-8 pb-2 opacity-100",
            )}
          >
            {section.label}
          </div>
          {index > 0 && (
            <div
              className={cn(
                "w-6 self-center bg-border transition-[opacity,margin,height] duration-300 ease-out",
                collapsed ? "mb-3 h-px opacity-100" : "mb-0 h-0 opacity-0",
              )}
            />
          )}
          {section.items.map(({ to, label, icon: Icon }) => {
            const isActive = isActivePath(pathname, to);
            // className en chaîne (pas en fonction) : le Slot de l'infobulle ne sait pas fusionner une fonction.
            const link = (
              <Link
                key={to}
                to={to}
                onClick={onNavigate}
                aria-label={label}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex items-center rounded-xl text-sm transition-colors duration-200",
                  collapsed ? "h-11 w-11 justify-center" : cn("px-3.5", large ? "h-12 text-[14.5px]" : "h-[42px]"),
                  isActive ? "font-medium text-background dark:text-[#121212]" : "text-foreground/85 hover:bg-sky/30",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId={indicatorId}
                    className="absolute inset-0 bg-foreground shadow-[0_8px_18px_-8px_rgba(18,18,18,0.5)] dark:bg-olive-light"
                    style={{ borderRadius: 12 }}
                    transition={{ type: "spring", stiffness: 260, damping: 30, mass: 0.9 }}
                  />
                )}
                <span className={cn("relative z-10 flex items-center transition-[gap] duration-300", collapsed ? "gap-0" : "gap-3")}>
                  <Icon
                    size={collapsed ? 19 : 17}
                    className={cn("transition-colors duration-200", isActive ? "text-olive-light dark:text-olive-dark" : "text-sage")}
                  />
                  <span
                    className={cn(
                      "overflow-hidden whitespace-nowrap transition-[opacity,max-width] duration-300 ease-out",
                      collapsed ? "max-w-0 opacity-0" : "max-w-[160px] opacity-100",
                    )}
                  >
                    {label}
                  </span>
                </span>
              </Link>
            );

            if (!collapsed) return link;
            return (
              <Tooltip key={to}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      ))}
    </>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <div className="relative h-full">
      <aside
        className={cn(
          "flex h-full flex-col gap-7 rounded-[28px] bg-[hsl(var(--surface-glass))] pb-3.5 pt-[22px] shadow-[0_1px_2px_rgba(18,18,18,0.04),0_30px_60px_-20px_rgba(51,63,15,0.14)] backdrop-blur-2xl transition-[width,padding] duration-380 ease-soft",
          collapsed ? "w-[76px] px-3" : "w-[248px] px-3.5",
        )}
      >
        <Logo className={cn("transition-[padding] duration-300", collapsed ? "justify-center gap-0" : "px-2")} compact={collapsed} />
        <div className="flex flex-1 flex-col gap-7 overflow-y-auto overflow-x-hidden">
          <NavSections collapsed={collapsed} />
        </div>
        <UserCard collapsed={collapsed} />
      </aside>

      {/* Zone de survol du haut de la sidebar : le bouton n'apparaît qu'ici (ou au focus clavier) */}
      <div className="group/top absolute -right-4 left-0 top-0 z-10 h-[78px]">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Déplier la barre latérale" : "Replier la barre latérale"}
          title={`${collapsed ? "Déplier" : "Replier"} (Ctrl+B)`}
          className="absolute right-1 top-6 flex h-7 w-7 items-center justify-center rounded-full bg-card text-sage opacity-0 shadow-[0_6px_16px_-6px_rgba(18,18,18,0.35)] transition-all hover:scale-110 hover:text-foreground focus-visible:opacity-100 group-hover/top:opacity-100"
        >
          <ChevronLeft size={15} className={cn("transition-transform duration-300", collapsed && "rotate-180")} />
        </button>
      </div>
    </div>
  );
}
