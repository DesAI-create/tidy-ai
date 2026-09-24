import { House, Files, Table2, MessagesSquare, Waypoints, Plug, Settings2, BookOpen, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: "Principal",
    items: [
      { to: "/", label: "Accueil", icon: House },
      { to: "/documents", label: "Documents", icon: Files },
      { to: "/query-excel", label: "Analyse", icon: Table2 },
      { to: "/chat", label: "Chat", icon: MessagesSquare },
      { to: "/graph", label: "Graphe", icon: Waypoints },
    ],
  },
  { label: "Connexions", items: [{ to: "/sources", label: "Sources", icon: Plug }] },
  {
    label: "Compte",
    items: [
      { to: "/settings", label: "Paramètres", icon: Settings2 },
      { to: "/guide", label: "Guide", icon: BookOpen },
    ],
  },
];

// Les 4 raccourcis de la barre mobile (le 5e bouton ouvre le menu complet).
export const MOBILE_TABS: NavItem[] = [
  NAV_SECTIONS[0].items[0],
  NAV_SECTIONS[0].items[1],
  NAV_SECTIONS[0].items[3],
  NAV_SECTIONS[0].items[4],
];
