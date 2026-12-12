import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Search,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { formatMonthLabel } from '../utils/rosterEngine.js';

const RULE_CATEGORY_SUMMARY = [
  {
    type: 'Unavailable Employee',
    label: 'Unavailable Employee',
    hint: 'On Leave, Comp-Off, or Weekly Off',
  },
  {
    type: 'Overlapping Assignment',
    label: 'Overlapping Assignment',
    hint: 'Pod mismatch, N→M turnaround, >6d streak',
  },
  {
    type: 'Insufficient Staffing',
    label: 'Insufficient Staffing',
    hint: 'Active process below minimum staff',
  },
  {
    type: 'Coverage Gap',
    label: 'Coverage Gap',
    hint: 'Zero staff on operating process day',
  },
];

export default function ConflictsView({
  activeMonth,
  conflicts,
  onResolveConflict,
  onResolveAll,
  onInspectConflictInRoster,
}) {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  const conflictTypes = useMemo(() => {
    const set = new Set(conflicts.map((c) => c.type));
    return ['All', ...Array.from(set)];
  }, [conflicts]);

  const countsByType = useMemo(() => {
    const counts = {};
    conflicts.forEach((c) => {
      counts[c.type] = (counts[c.type] || 0) + 1;
    });
    return counts;
  }, [conflicts]);

  const filteredConflicts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conflicts.filter((c) => {
      if (severityFilter !== 'All' && c.severity !== severityFilter.toLowerCase()) return false;
      if (typeFilter !== 'All' && c.type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.podName.toLowerCase().includes(q) ||
        c.brandName.toLowerCase().includes(q) ||
        (c.processName || '').toLowerCase().includes(q)
      );
    });
  }, [conflicts, search, severityFilter, typeFilter]);

  const criticalCount = conflicts.filter((c) => c.severity === 'critical').length;
  const warningCount = conflicts.filter((c) => c.severity === 'warning').length;
  const autoFixableCount = conflicts.filter((c) => c.fixType !== 'manual').length;

  return (
    <div className="space-y-5">
      {/* Top Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Conflicts</p>
          <p
            className={`mt-2 font-display text-3xl font-semibold tabular-nums ${
              conflicts.length > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {conflicts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active month: {formatMonthLabel(activeMonth)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Critical Violations</p>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {criticalCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Unavailable staff · Coverage gaps · Turnaround &lt; 8h
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Staffing &amp; Rule Warnings</p>
          <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {warningCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Minimum staffing · Weekly offs · Overtime · Closed days
          </p>
        </div>
      </div>

      {/* Category Quick-Filter Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {RULE_CATEGORY_SUMMARY.map((cat) => {
          const count = countsByType[cat.type] || 0;
          const active = typeFilter === cat.type;
          return (
            <button
              key={cat.type}
              type="button"
              onClick={() => setTypeFilter(active ? 'All' : cat.type)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                active
                  ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{cat.label}</p>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    count > 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {count}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{cat.hint}</p>
            </button>
          );
        })}
      </div>

      {/* Filters & Bulk Resolve */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee, brand, process, pod..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by conflict type"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {conflictTypes.map((type) => (
              <option key={type} value={type}>
                {type === 'All' ? 'All Rule Types' : type}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {['All', 'Critical', 'Warning'].map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  severityFilter === sev
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        {autoFixableCount > 0 ? (
          <button
            type="button"
            onClick={onResolveAll}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Wrench className="h-4 w-4" />
            Resolve All ({autoFixableCount})
          </button>
        ) : null}
      </div>

      {/* Conflict Queue */}
      {filteredConflicts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600 dark:text-emerald-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {conflicts.length === 0 ? 'All Roster Conflicts Resolved' : 'No Matching Conflicts'}
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {conflicts.length === 0
              ? `Every employee shift, availability constraint, and process minimum in ${formatMonthLabel(activeMonth)} is compliant.`
              : 'Adjust your search, rule type, or severity filter to view other alerts.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {conflicts.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSeverityFilter('All');
                  setTypeFilter('All');
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Clear Filters
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onInspectConflictInRoster(null)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <CalendarRange className="h-4 w-4" />
              View Monthly Roster
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filteredConflicts.map((conflict) => (
            <div
              key={conflict.id}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3.5">
                {conflict.severity === 'critical' ? (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                )}

                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span
                      className={`font-semibold ${
                        conflict.severity === 'critical'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {conflict.severity === 'critical' ? 'Critical' : 'Warning'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {conflict.type}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Day {conflict.day}</span>
                    <span aria-hidden="true">·</span>
                    <span>{conflict.brandName}</span>
                    {conflict.processName ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{conflict.processName}</span>
                      </>
                    ) : null}
                    {conflict.podName && conflict.podName !== conflict.processName ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{conflict.podName}</span>
                      </>
                    ) : null}
                  </div>

                  <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {conflict.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {conflict.description}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                <button
                  type="button"
                  onClick={() => onInspectConflictInRoster(conflict)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <CalendarRange className="h-3.5 w-3.5" />
                  Inspect Roster
                </button>

                {conflict.fixType !== 'manual' ? (
                  <button
                    type="button"
                    onClick={() => onResolveConflict(conflict)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    {conflict.suggestedFixLabel}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
