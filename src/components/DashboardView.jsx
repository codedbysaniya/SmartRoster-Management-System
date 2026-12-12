import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { OPERATING_RULES, SHIFT_TYPES } from '../data/seedData.js';
import {
  formatMonthLabel,
  getDaysInMonth,
  getEffectiveOperatingRule,
  getEmployeeMonthStats,
  isDateOperatingForRule,
} from '../utils/rosterEngine.js';

export default function DashboardView({
  activeMonth,
  onChangeMonth,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = [],
  monthGrid,
  conflicts,
  onNavigate,
  onResolveConflict,
}) {
  const [hoveredDay, setHoveredDay] = useState(null);
  const daysCount = getDaysInMonth(activeMonth);

  const brandMap = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b])), [brands]);
  const processMap = useMemo(() => Object.fromEntries(processes.map((p) => [p.id, p])), [processes]);
  const holidayDateSet = useMemo(
    () => new Set(publicHolidays.map((h) => h.date)),
    [publicHolidays]
  );

  const metrics = useMemo(() => {
    const activeEmployees = employees.filter((e) => e.status === 'Active');
    const leaveEmployees = employees.filter((e) => e.status === 'On Leave');
    let totalHours = 0;
    let totalWorkShifts = 0;

    employees.forEach((emp) => {
      const stats = getEmployeeMonthStats(monthGrid[emp.id], daysCount);
      totalHours += stats.hours;
      totalWorkShifts += stats.shifts;
    });

    // Pod coverage calculation strictly over OPERATING days per pod rule
    let metPodDays = 0;
    let totalOperatingPodDays = 0;
    pods.forEach((pod) => {
      if (pod.status !== 'Active') return;
      const proc = processMap[pod.processId];
      const brand = brandMap[pod.brandId];
      const effectiveRule = getEffectiveOperatingRule(proc, brand);
      const minReq = Math.max(1, Number(proc?.minStaffPerDay || 1));
      const members = employees.filter((e) => e.podId === pod.id);

      for (let d = 1; d <= daysCount; d++) {
        if (!isDateOperatingForRule(activeMonth, d, effectiveRule, holidayDateSet)) continue;
        totalOperatingPodDays += 1;
        const working = members.filter((m) => SHIFT_TYPES[monthGrid[m.id]?.[d]]?.isWork).length;
        if (working >= minReq) metPodDays += 1;
      }
    });

    const coverageRate =
      totalOperatingPodDays > 0 ? Math.round((metPodDays / totalOperatingPodDays) * 1000) / 10 : 100;

    return {
      activeCount: activeEmployees.length,
      leaveCount: leaveEmployees.length,
      totalCount: employees.length,
      totalHours,
      totalWorkShifts,
      coverageRate,
      criticalConflicts: conflicts.filter((c) => c.severity === 'critical').length,
      warningConflicts: conflicts.filter((c) => c.severity === 'warning').length,
    };
  }, [employees, pods, processMap, brandMap, activeMonth, holidayDateSet, monthGrid, daysCount, conflicts]);

  const dailySeries = useMemo(() => {
    const days = [];
    for (let d = 1; d <= daysCount; d++) {
      let M = 0;
      let A = 0;
      let N = 0;
      let LV = 0;
      employees.forEach((emp) => {
        const code = monthGrid[emp.id]?.[d] || 'OFF';
        if (code === 'M') M += 1;
        else if (code === 'A') A += 1;
        else if (code === 'N') N += 1;
        else if (code === 'LV' || code === 'CO') LV += 1;
      });
      days.push({ day: d, M, A, N, LV, activeTotal: M + A + N });
    }
    return days;
  }, [daysCount, employees, monthGrid]);

  const maxDailyActive = useMemo(
    () => Math.max(1, ...dailySeries.map((d) => d.activeTotal)),
    [dailySeries]
  );

  const podSummary = useMemo(() => {
    return pods.map((pod) => {
      const brand = brandMap[pod.brandId];
      const process = processMap[pod.processId];
      const effectiveRule = getEffectiveOperatingRule(process, brand);
      const members = employees.filter((e) => e.podId === pod.id);
      const minRequired = Math.max(1, Number(process?.minStaffPerDay || 1));

      let operatingDays = 0;
      let daysMet = 0;
      let totalScheduledShifts = 0;

      for (let d = 1; d <= daysCount; d++) {
        if (!isDateOperatingForRule(activeMonth, d, effectiveRule, holidayDateSet)) continue;
        operatingDays += 1;
        const working = members.filter((m) => SHIFT_TYPES[monthGrid[m.id]?.[d]]?.isWork).length;
        totalScheduledShifts += working;
        if (working >= minRequired) daysMet += 1;
      }

      const avgDaily = operatingDays > 0 ? (totalScheduledShifts / operatingDays).toFixed(1) : '0.0';
      const podConflicts = conflicts.filter((c) => c.podId === pod.id).length;
      const health =
        daysMet < operatingDays
          ? 'Understaffed'
          : podConflicts > 0
            ? 'Review Needed'
            : 'Nominal';

      return {
        pod,
        brand,
        process,
        effectiveRuleLabel: OPERATING_RULES[effectiveRule]?.shortLabel || effectiveRule,
        memberCount: members.length,
        minRequired,
        avgDaily,
        daysMet,
        operatingDays,
        podConflicts,
        health,
      };
    });
  }, [pods, brandMap, processMap, employees, daysCount, activeMonth, holidayDateSet, monthGrid, conflicts]);

  const activeHover = hoveredDay ? dailySeries.find((d) => d.day === hoveredDay) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:hidden">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {formatMonthLabel(activeMonth)}
        </span>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onChangeMonth(-1)}
            aria-label="Previous month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(1)}
            aria-label="Next month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <section aria-label="Key workforce metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('employees')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Workforce</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {metrics.activeCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {metrics.totalCount} total · {metrics.leaveCount} on leave
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('roster')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Scheduled Hours</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {metrics.totalHours.toLocaleString()}h
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {metrics.totalWorkShifts} shifts · {formatMonthLabel(activeMonth)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pods')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Operating-Day Coverage</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {metrics.coverageRate}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {pods.length} pods · {brands.length} brands · {publicHolidays.length} holidays
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('conflicts')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Conflicts</p>
          <p
            className={`mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums ${
              conflicts.length > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {conflicts.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {metrics.criticalConflicts} critical · {metrics.warningConflicts} warnings
          </p>
        </button>
      </section>

      {/* Main Analytics + Conflicts Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Shift Coverage
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Active staff distribution across Morning, Afternoon, and Night shifts for{' '}
                {formatMonthLabel(activeMonth)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-sky-500" />
                Morning
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
                Afternoon
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
                Night
              </span>
            </div>
          </div>

          <div className="mt-4 h-7 text-xs text-slate-600 tabular-nums dark:text-slate-300">
            {activeHover ? (
              <span>
                Day {activeHover.day}:{' '}
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  {activeHover.activeTotal} scheduled
                </strong>{' '}
                ({activeHover.M} Morning · {activeHover.A} Afternoon · {activeHover.N} Night
                {activeHover.LV > 0 ? ` · ${activeHover.LV} Leave/Comp` : ''})
              </span>
            ) : (
              <span className="text-slate-400 dark:text-slate-500">
                Hover over any day bar to inspect shift counts
              </span>
            )}
          </div>

          <div className="mt-2 flex h-44 items-end gap-1 border-b border-slate-200 pb-2 dark:border-slate-800">
            {dailySeries.map((d) => {
              const totalHeightPct = (d.activeTotal / maxDailyActive) * 100;
              const mPct = d.activeTotal ? (d.M / d.activeTotal) * 100 : 0;
              const aPct = d.activeTotal ? (d.A / d.activeTotal) * 100 : 0;
              const nPct = d.activeTotal ? (d.N / d.activeTotal) * 100 : 0;

              return (
                <div
                  key={d.day}
                  onMouseEnter={() => setHoveredDay(d.day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <div
                    className="flex w-full max-w-[18px] flex-col justify-end overflow-hidden rounded-t-sm transition-opacity group-hover:opacity-85"
                    style={{ height: `${Math.max(4, totalHeightPct)}%` }}
                  >
                    {d.N > 0 ? <div className="w-full bg-indigo-500" style={{ height: `${nPct}%` }} /> : null}
                    {d.A > 0 ? <div className="w-full bg-amber-500" style={{ height: `${aPct}%` }} /> : null}
                    {d.M > 0 ? <div className="w-full bg-sky-500" style={{ height: `${mPct}%` }} /> : null}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
            <span>Day 1</span>
            <span>Day 8</span>
            <span>Day 15</span>
            <span>Day 22</span>
            <span>Day {daysCount}</span>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Schedule Alerts
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('conflicts')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {conflicts.length === 0 ? (
              <div className="mt-6 flex flex-col items-center rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
                <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                <p className="mt-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                  No Roster Conflicts
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  All shifts, operating rules, leaves, and pod minimums are compliant for {formatMonthLabel(activeMonth)}.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {conflicts.slice(0, 4).map((conflict) => (
                  <li key={conflict.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start gap-2.5">
                      {conflict.severity === 'critical' ? (
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {conflict.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {conflict.type} · Day {conflict.day} · {conflict.podName}
                        </p>
                        {conflict.fixType !== 'manual' ? (
                          <button
                            type="button"
                            onClick={() => onResolveConflict(conflict)}
                            className="mt-1.5 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Quick Fix: {conflict.suggestedFixLabel}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('roster')}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <CalendarRange className="h-4 w-4" />
            Open Monthly Roster
          </button>
        </section>
      </div>

      {/* Pod Readiness Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Pod Coverage Readiness
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Evaluated strictly on each pod&apos;s operating days under brand and process calendar rules
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pods')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            Manage Pods
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-6 py-3">Pod</th>
                <th className="px-6 py-3">Brand & Process</th>
                <th className="px-6 py-3">Operating Rule</th>
                <th className="px-6 py-3 text-right">Members</th>
                <th className="px-6 py-3 text-right">Daily Min</th>
                <th className="px-6 py-3 text-right">Compliant Op. Days</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {podSummary.map((row) => (
                <tr key={row.pod.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-6 py-3 font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                    {row.pod.name}
                  </td>
                  <td className="px-6 py-3 text-slate-600 whitespace-nowrap dark:text-slate-300">
                    {row.brand?.name || '—'} · {row.process?.name || '—'}
                  </td>
                  <td className="px-6 py-3 text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                    {row.effectiveRuleLabel}
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                    {row.memberCount} / {row.pod.targetHeadcount}
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                    {row.minRequired}
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                    {row.daysMet} / {row.operatingDays}
                  </td>
                  <td className="px-6 py-3 whitespace-nowrap">
                    {row.health === 'Nominal' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Nominal
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {row.health}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
