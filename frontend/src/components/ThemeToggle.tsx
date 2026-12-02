import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className = '' }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E0DDD6] dark:border-[#262B34] bg-white dark:bg-[#15181D] text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] hover:bg-[#FAF9F7] dark:hover:bg-[#1E222A] transition-colors cursor-pointer ${
        compact ? 'p-2' : 'px-3 py-1.5 text-xs font-medium'
      } ${className}`}
    >
      {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
      {!compact && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
