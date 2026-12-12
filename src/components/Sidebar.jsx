import {
  AlertTriangle,
  Building2,
  CalendarRange,
  GitBranch,
  Layers,
  LayoutDashboard,
  Moon,
  RotateCcw,
  Sun,
  Users,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'brands', label: 'Brands', icon: Building2 },
  { id: 'processes', label: 'Processes', icon: GitBranch },
  { id: 'pods', label: 'Pods', icon: Layers },
  { id: 'roster', label: 'Monthly Roster', icon: CalendarRange },
  { id: 'conflicts', label: 'Conflicts', icon: AlertTriangle },
];

export default function Sidebar({
  activeSection,
  onSelectSection,
  conflictCount,
  theme,
  onToggleTheme,
  onRequestReset,
  mobileOpen,
  onCloseMobile,
}) {
  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-blue-600 dark:text-blue-500"
            >
              <rect x="2" y="3" width="20" height="18" rx="4" stroke="currentColor" strokeWidth="2" />
              <path d="M2 9H22" stroke="currentColor" strokeWidth="2" />
              <rect x="6" y="13" width="4" height="4" rx="1" fill="currentColor" />
              <rect x="13" y="13" width="5" height="4" rx="1" fill="currentColor" fillOpacity="0.45" />
            </svg>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100">
              SmartRoster
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'conflicts' && conflictCount > 0 ? (
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      isActive ? 'text-red-200' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {conflictCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1 border-t border-slate-200 px-3 py-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
          <span className="whitespace-nowrap">{theme === 'dark' ? 'Light Appearance' : 'Dark Appearance'}</span>
        </button>
        <button
          type="button"
          onClick={onRequestReset}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">Reset Demo Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-slate-200 dark:lg:border-slate-800">
        {navContent}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={onCloseMobile} aria-hidden="true" />
          <div className="relative z-10 w-64 max-w-[80vw] border-r border-slate-200 dark:border-slate-800">
            {navContent}
          </div>
        </div>
      ) : null}
    </>
  );
}
