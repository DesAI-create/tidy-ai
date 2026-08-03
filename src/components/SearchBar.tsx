import { Search } from "lucide-react";
import { useState } from "react";
import { motion } from "framer-motion";

interface SearchBarProps {
  onSearch: (query: string) => void;
  defaultValue?: string;
  autoFocus?: boolean;
}

export function SearchBar({ onSearch, defaultValue = "", autoFocus }: SearchBarProps) {
  const [value, setValue] = useState(defaultValue);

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
      className="w-full max-w-2xl mx-auto"
    >
      <div className="relative group">
        <div className="absolute -inset-0.5 gradient-bg rounded-2xl opacity-30 group-hover:opacity-50 blur-sm transition-opacity duration-300" />
        <div className="relative flex items-center bg-card rounded-2xl border border-border/50 shadow-lg overflow-hidden">
          <Search className="ml-5 text-muted-foreground" size={22} />
          <input
            type="text"
            placeholder="Rechercher un document..."
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus={autoFocus}
            className="flex-1 px-4 py-4 bg-transparent text-foreground placeholder:text-muted-foreground focus:outline-none text-lg font-sans"
          />
          <button
            type="submit"
            className="gradient-bg text-primary-foreground px-6 py-2.5 mr-2 rounded-xl font-medium hover:opacity-90 transition-opacity"
          >
            Rechercher
          </button>
        </div>
      </div>
    </motion.form>
  );
}
