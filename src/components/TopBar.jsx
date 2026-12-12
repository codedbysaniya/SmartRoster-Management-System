import { ChevronLeft, ChevronRight, Menu } from 'lucide-react';
import { formatMonthLabel } from '../utils/rosterEngine.js';

export default function TopBar({
  sectionLabel,
  activeMonth,
  onChangeMonth,
  onOpenMobileNav,
  primaryAction,
}) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-slate-500 sm:inline dark:text-slate-400">SmartRoster</span>
          <span className="hidden text-slate-300 sm:inline dark:text-slate-700">/</span>
          <h1 className="truncate font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {sectionLabel}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div className="hidden items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 sm:flex dark:border-slate-800 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => onChangeMonth(-1)}
            aria-label="Previous month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2.5 text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap dark:text-slate-200">
            {formatMonthLabel(activeMonth)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(1)}
            aria-label="Next month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {primaryAction ? (
          <button
            type="button"
            onClick={primaryAction.onClick}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            {primaryAction.icon ? <primaryAction.icon className="h-4 w-4 shrink-0" /> : null}
            <span>{primaryAction.label}</span>
          </button>
        ) : null}
      </div>
    </header>
  );
}
