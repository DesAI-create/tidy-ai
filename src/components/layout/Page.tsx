import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Colonne centrée standard des pages de contenu.
export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return (
    <main
      className={cn(
        "mx-auto flex w-full flex-col gap-7 px-4 pb-10 pt-4 lg:px-2 lg:pt-6",
        "transition-[max-width] duration-380 ease-soft",
        wide
          ? "max-w-[1040px] group-data-[sidebar=collapsed]/shell:max-w-[1240px]"
          : "max-w-[760px] group-data-[sidebar=collapsed]/shell:max-w-[860px]",
        className,
      )}
    >
      {children}
    </main>
  );
}

// Titre serif (le mot clé passe en italique via <em>) + sous-titre + actions à droite.
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <h1 className="text-[40px] leading-none tracking-[-0.02em] md:text-5xl [&_em]:italic">{title}</h1>
        {subtitle && <p className="mt-3 text-[14.5px] text-sage">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

// Pastille d'icône arrondie (teinte douce).
export function IconTile({
  icon: Icon,
  className,
  size = 22,
}: {
  icon: LucideIcon;
  className?: string;
  size?: number;
}) {
  return (
    <div className={cn("flex shrink-0 items-center justify-center", className)}>
      <Icon size={size} />
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3.5 rounded-[28px] bg-card/70 p-12 text-center",
        className,
      )}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-[#DCEAF0] to-[#E7E9C8] text-olive-dark dark:from-secondary dark:to-secondary">
        <Icon size={26} />
      </div>
      <div className="font-display text-2xl">{title}</div>
      {description && <div className="text-[14.5px] text-sage">{description}</div>}
      {action}
    </div>
  );
}

export function DocumentSkeletons({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="surface flex gap-4 rounded-3xl p-5">
          <div className="h-[46px] w-[46px] rounded-[15px] bg-tint" />
          <div className="flex flex-1 flex-col gap-2.5 pt-1">
            <div className="skeleton-shimmer h-3 w-[38%] rounded-lg" />
            <div className="h-2.5 w-[86%] rounded-lg bg-tint" />
            <div className="h-2.5 w-[60%] rounded-lg bg-tint" />
          </div>
        </div>
      ))}
    </div>
  );
}
