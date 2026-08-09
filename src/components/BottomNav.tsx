import { Home, FolderOpen, MessageSquare, Settings, Network, Database, Table2 } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/", icon: Home, label: "Accueil" },
  { to: "/documents", icon: FolderOpen, label: "Documents" },
  { to: "/query-excel", icon: Table2, label: "Analyse" },
  { to: "/sources", icon: Database, label: "Sources" },
  { to: "/chat", icon: MessageSquare, label: "Chat" },
  { to: "/graph", icon: Network, label: "Graphe" },
  { to: "/settings", icon: Settings, label: "Paramètres" },
];

export const BottomNav = () => {
  const location = useLocation();
  if (location.pathname === "/auth") return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border/50 bg-background/80 backdrop-blur-xl">
      <div className="max-w-4xl mx-auto flex items-center justify-around h-16">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-colors",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )
            }
          >
            <Icon size={22} />
            <span className="text-xs font-medium">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
};
