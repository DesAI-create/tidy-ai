import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

interface MessageBubbleProps {
  role: "user" | "assistant";
  children: ReactNode;
  animate?: boolean;
}

// Bulle utilisateur = pilule noire à droite ; réponse de l'assistant = texte libre avec avatar en dégradé.
export function MessageBubble({ role, children, animate }: MessageBubbleProps) {
  const Wrapper = animate ? motion.div : "div";
  const animProps = animate
    ? { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 } }
    : {};

  if (role === "user") {
    return (
      <Wrapper {...animProps} className="flex justify-end">
        <div className="max-w-[78%] rounded-[24px_24px_6px_24px] bg-foreground px-5 py-[13px] text-[14.5px] leading-normal text-background dark:bg-[#EEEAD9] dark:text-[#121212]">
          {children}
        </div>
      </Wrapper>
    );
  }
  return (
    <Wrapper {...animProps} className="flex gap-3.5">
      <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky to-olive-light text-[#333F0F]">
        <Sparkles size={15} />
      </div>
      <div className="min-w-0 flex-1 text-pretty text-[15px] leading-[1.7]">{children}</div>
    </Wrapper>
  );
}

// Indicateur "l'IA réfléchit" (trois points + libellé).
export function ThinkingPill({ label }: { label: string }) {
  return (
    <div className="inline-flex h-9 items-center gap-2.5 rounded-full bg-card/80 px-4 text-[13.5px] text-foreground/75">
      <span className="flex gap-1">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-olive" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-olive-light [animation-delay:150ms]" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky [animation-delay:300ms]" />
      </span>
      {label}
    </div>
  );
}
