import { ArrowRight, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface SearchBarProps {
  onSearch: (query: string) => void;
  defaultValue?: string;
  autoFocus?: boolean;
  size?: "hero" | "compact";
}

export function SearchBar({ onSearch, defaultValue = "", autoFocus, size = "hero" }: SearchBarProps) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);
  const hero = size === "hero";

  // ⌘K / Ctrl+K met le focus dans la barre de recherche.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) onSearch(value.trim());
  };

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="w-full"
    >
      <div
        className={cn(
          "flex items-center gap-3.5 rounded-full bg-card/95 shadow-[0_20px_40px_-20px_rgba(18,18,18,0.3)] focus-within:shadow-[0_0_0_1.5px_hsl(var(--olive)),0_0_0_5px_hsl(var(--olive-light)/0.3)]",
          hero ? "h-[68px] pl-[26px] pr-2.5" : "h-[60px] pl-6 pr-2",
        )}
      >
        <Search className="shrink-0 text-sage" size={hero ? 21 : 19} />
        <input
          ref={inputRef}
          type="text"
          placeholder="Posez une question ou cherchez un document…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          className={cn(
            "min-w-0 flex-1 bg-transparent text-foreground placeholder:text-sage/80 focus:outline-none",
            hero ? "text-[17px]" : "text-base",
          )}
        />
        {!hero && value && (
          <button
            type="button"
            onClick={() => setValue("")}
            aria-label="Effacer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint text-sage"
          >
            <X size={15} />
          </button>
        )}
        <kbd className="hidden shrink-0 rounded-[9px] bg-tint px-2 py-1 font-mono text-xs text-sage sm:block">⌘K</kbd>
        <button
          type="submit"
          aria-label="Rechercher"
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-transform hover:scale-105 dark:bg-olive-light dark:text-[#121212]",
            hero ? "h-[50px] w-[50px]" : "h-11 w-11",
          )}
        >
          <ArrowRight size={19} />
        </button>
      </div>
    </motion.form>
  );
}
