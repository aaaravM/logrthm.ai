import { Moon, Sun } from "lucide-react";
import type { MouseEvent } from "react";
import { setTheme, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * The light/dark switch in the header. It starts on the device's theme; a
 * press switches and remembers. The sun and moon trade places with a turn,
 * and the new theme grows out of the switch (lib/theme.ts).
 */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme();
  const next = theme === "light" ? "dark" : "light";
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Switch to ${next} theme`}
      className={cn("theme-toggle relative grid size-11 place-items-center text-paper", className)}
    >
      <Sun aria-hidden="true" size={20} strokeWidth={1.5} className="theme-toggle-sun col-start-1 row-start-1" />
      <Moon aria-hidden="true" size={20} strokeWidth={1.5} className="theme-toggle-moon col-start-1 row-start-1" />
    </button>
  );
}
