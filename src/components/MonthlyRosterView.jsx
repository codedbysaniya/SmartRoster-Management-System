import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import Modal from './Modal.jsx';
import { OPERATING_RULES, SHIFT_TYPES } from '../data/seedData.js';
import {
  exportRosterToCsv,
  formatMonthLabel,
  getDayBreakdown,
  getDaysInMonth,
  getEffectiveOperatingRule,
  getEmployeeMonthStats,
  getEmployeePrimaryContext,
  getEmployeesForProcess,
  getProcessDailyCoverage,
  getWeekdayIndex,
  getWeekdayShort,
  isWeekendDay,
  toIsoDate,
  validateSingleShiftEdit,
} from '../utils/rosterEngine.js';

const SHIFT_ORDER = ['M', 'A', 'N', 'OFF', 'LV', 'CO', 'HOL'];
const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ROSTER_SCOPES = [
  { id: 'company', label: 'Company-wide' },
  { id: 'pod', label: 'Pod-wise' },
  { id: 'brand', label: 'Brand-wise' },
  { id: 'process', label: 'Process-wise' },
  { id: 'employee', label: 'Employee-wise' },
];

export default function MonthlyRosterView({
  activeMonth,
  onChangeMonth,
  onSelectMonthKey,
  employees,
  brands,
  processes,
  pods,
  publicHolidays,
  monthGrid,
  conflicts,
  lastReport,
  onDismissReport,
  availabilityImpact,
  onDismissAvailabilityImpact,
  rosterScope = 'company',
  onChangeRosterScope,
  podFilter = 'All',
  onChangePodFilter,
  brandFilter = 'All',
  onChangeBrandFilter,
  processFilter = 'All',
  onChangeProcessFilter,
  employeeFilter = '',
  onChangeEmployeeFilter,
  onUpdateShift,
  onGenerateFullRoster,
  onValidateRoster,
  onOpenHolidays,
  onOpenAvailability,
  onNavigateConflicts,
}) {
  const [search, setSearch] = useState('');
  const [selectedCell, setSelectedCell] = useState(null); // { employeeId, day, previousCode, warnings }
  const [dayModalDay, setDayModalDay] = useState(null);

  const daysCount = getDaysInMonth(activeMonth);
  const daysArray = useMemo(() => Array.from({ length: daysCount }, (_, i) => i + 1), [daysCount]);

  const brandMap = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b])), [brands]);
  const processMap = useMemo(() => Object.fromEntries(processes.map((p) => [p.id, p])), [processes]);
  const podMap = useMemo(() => Object.fromEntries(pods.map((p) => [p.id, p])), [pods]);
  const holidayMap = useMemo(
    () => Object.fromEntries(publicHolidays.map((h) => [h.date, h])),
    [publicHolidays]
  );

  const conflictCellMap = useMemo(() => {
    const map = {};
    conflicts.forEach((c) => {
      if (c.employeeId && c.day) {
        const key = `${c.employeeId}:${c.day}`;
        if (!map[key]) map[key] = [];
        map[key].push(c);
      }
    });
    return map;
  }, [conflicts]);

  const searchFilteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (emp) =>
        emp.name.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q)
    );
  }, [employees, search]);

  const processCoverage = useMemo(
    () =>
      getProcessDailyCoverage(
        activeMonth,
        monthGrid,
        employees,
        brands,
        processes,
        pods,
        publicHolidays
      ),
    [activeMonth, monthGrid, employees, brands, processes, pods, publicHolidays]
  );

  const processCoverageMap = useMemo(
    () => Object.fromEntries(processCoverage.map((row) => [row.process.id, row])),
    [processCoverage]
  );

  // Active employee for Employee-wise view
  const activeEmployeeId = useMemo(() => {
    if (employeeFilter && employees.some((e) => e.id === employeeFilter)) {
      return employeeFilter;
    }
    return searchFilteredEmployees[0]?.id || employees[0]?.id || '';
  }, [employeeFilter, employees, searchFilteredEmployees]);

  const activeEmployee = useMemo(
    () => employees.find((e) => e.id === activeEmployeeId) || null,
    [employees, activeEmployeeId]
  );

  // Pod-wise grouped sections
  const podGroups = useMemo(() => {
    const targetPods = podFilter === 'All' ? pods : pods.filter((p) => p.id === podFilter);
    return targetPods.map((pod) => {
      const brand = brandMap[pod.brandId];
      const proc = processMap[pod.processId];
      const procCov = proc ? processCoverageMap[proc.id] : null;
      const members = searchFilteredEmployees.filter((emp) => emp.podId === pod.id);
      const lead = employees.find((e) => e.id === pod.leadEmployeeId);
      const minRequired = Math.max(1, Number(proc?.minStaffPerDay || 1));

      return {
        pod,
        brand,
        process: proc,
        lead,
        members,
        minRequired,
        procCoverage: procCov,
      };
    });
  }, [pods, podFilter, brandMap, processMap, processCoverageMap, searchFilteredEmployees, employees]);

  // Brand-wise grouped sections
  const brandGroups = useMemo(() => {
    const targetBrands = brandFilter === 'All' ? brands : brands.filter((b) => b.id === brandFilter);
    return targetBrands.map((brand) => {
      const brandEmployees = searchFilteredEmployees.filter(
        (emp) =>
          (emp.brandIds || []).includes(brand.id) ||
          (emp.podId && podMap[emp.podId]?.brandId === brand.id)
      );
      const brandProcesses = processCoverage.filter((row) => row.process.brandId === brand.id);
      const crossTrainedCount = brandEmployees.filter((e) => (e.brandIds || []).length > 1).length;
      return {
        brand,
        employees: brandEmployees,
        processes: brandProcesses,
        crossTrainedCount,
      };
    });
  }, [brands, brandFilter, searchFilteredEmployees, podMap, processCoverage]);

  // Process-wise grouped sections
  const filteredProcessCoverage = useMemo(() => {
    if (processFilter === 'All') return processCoverage;
    return processCoverage.filter((row) => row.process.id === processFilter);
  }, [processCoverage, processFilter]);

  const focusedProcessRow = useMemo(() => {
    if (processFilter !== 'All') {
      return processCoverageMap[processFilter] || null;
    }
    return filteredProcessCoverage[0] || null;
  }, [processFilter, processCoverageMap, filteredProcessCoverage]);

  const focusedProcessStaff = useMemo(() => {
    if (!focusedProcessRow) return [];
    const assigned = getEmployeesForProcess(focusedProcessRow.process.id, employees, pods);
    const q = search.trim().toLowerCase();
    if (!q) return assigned;
    return assigned.filter(
      (e) => e.name.toLowerCase().includes(q) || e.code.toLowerCase().includes(q)
    );
  }, [focusedProcessRow, employees, pods, search]);

  const companyDailyTotals = useMemo(() => {
    return daysArray.map((day) => {
      let count = 0;
      searchFilteredEmployees.forEach((emp) => {
        const code = monthGrid[emp.id]?.[day] || 'OFF';
        if (SHIFT_TYPES[code]?.isWork) count += 1;
      });
      return count;
    });
  }, [daysArray, searchFilteredEmployees, monthGrid]);

  const dayBreakdown = useMemo(() => {
    if (!dayModalDay) return null;
    const safeDay = Math.min(dayModalDay, daysCount);
    return getDayBreakdown(
      activeMonth,
      safeDay,
      monthGrid,
      employees,
      brands,
      processes,
      pods,
      publicHolidays
    );
  }, [dayModalDay, daysCount, activeMonth, monthGrid, employees, brands, processes, pods, publicHolidays]);

  const selectedEmployee = selectedCell
    ? employees.find((e) => e.id === selectedCell.employeeId)
    : null;
  const selectedContext = selectedEmployee
    ? getEmployeePrimaryContext(selectedEmployee, brands, processes, pods)
    : null;
  const selectedCellConflicts = selectedCell
    ? conflictCellMap[`${selectedCell.employeeId}:${selectedCell.day}`] || []
    : [];

  const handleApplyCellEdit = (emp, day, newCode) => {
    const currentCode = monthGrid[emp.id]?.[day] || 'OFF';
    const warnings = validateSingleShiftEdit(
      emp,
      activeMonth,
      day,
      newCode,
      monthGrid,
      employees,
      brands,
      processes,
      pods,
      publicHolidays
    );
    onUpdateShift(emp.id, day, newCode);
    setSelectedCell({
      employeeId: emp.id,
      day,
      previousCode: selectedCell?.previousCode ?? currentCode,
      warnings,
    });
  };

  const handleExportCurrentScope = () => {
    if (rosterScope === 'pod' && podFilter !== 'All') {
      const list = employees.filter((e) => e.podId === podFilter);
      exportRosterToCsv(activeMonth, monthGrid, list, brands, processes, pods);
      return;
    }
    if (rosterScope === 'brand' && brandFilter !== 'All') {
      const list = employees.filter((e) => (e.brandIds || []).includes(brandFilter));
      exportRosterToCsv(activeMonth, monthGrid, list, brands, processes, pods);
      return;
    }
    if (rosterScope === 'process' && processFilter !== 'All') {
      const list = getEmployeesForProcess(processFilter, employees, pods);
      exportRosterToCsv(activeMonth, monthGrid, list, brands, processes, pods);
      return;
    }
    if (rosterScope === 'employee' && activeEmployee) {
      exportRosterToCsv(activeMonth, monthGrid, [activeEmployee], brands, processes, pods);
      return;
    }
    exportRosterToCsv(activeMonth, monthGrid, searchFilteredEmployees, brands, processes, pods);
  };

  // Shared Matrix Table Renderer (used by Company-wide, Pod-wise, Brand-wise, Process-wise staff)
  const renderMatrixTable = ({
    rows,
    footerLabel = 'Daily Working Headcount',
    footerTotals = null,
    minRequiredForFooter = null,
    highlightProcessRule = null,
  }) => {
    if (rows.length === 0) {
      return (
        <div className="px-6 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No employees match this scope or search filter.
        </div>
      );
    }

    const holidaySet = new Set(publicHolidays.map((h) => h.date));

    return (
      <div className="roster-scroll overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
              <th className="sticky left-0 z-10 min-w-[225px] border-r border-slate-200 bg-slate-50 px-4 py-2.5 font-medium dark:border-slate-800 dark:bg-slate-950">
                Employee · Brands · Pod
              </th>
              {daysArray.map((day) => {
                const weekend = isWeekendDay(activeMonth, day);
                const hol = holidayMap[toIsoDate(activeMonth, day)];
                return (
                  <th
                    key={day}
                    className={`min-w-[42px] p-0 text-center font-mono tabular-nums ${
                      hol
                        ? 'bg-rose-50/90 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        : weekend
                          ? 'bg-slate-100/80 dark:bg-slate-900/80'
                          : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setDayModalDay(day)}
                      title={
                        hol
                          ? `Public Holiday: ${hol.name} — Click to view day breakdown`
                          : `Click to view who is working & off on Day ${day}`
                      }
                      className="w-full px-1 py-2 transition-colors hover:bg-blue-50/70 dark:hover:bg-blue-950/40"
                    >
                      <div className="text-[10px] font-normal opacity-75">
                        {hol ? 'HOL' : getWeekdayShort(activeMonth, day)}
                      </div>
                      <div className="text-xs font-semibold">{day}</div>
                    </button>
                  </th>
                );
              })}
              <th className="min-w-[62px] border-l border-slate-200 bg-slate-50 px-3 py-2 text-right font-medium dark:border-slate-800 dark:bg-slate-950">
                Shifts
              </th>
              <th className="min-w-[66px] bg-slate-50 px-3 py-2 text-right font-medium dark:bg-slate-950">
                Hours
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((emp) => {
              const empRow = monthGrid[emp.id] || {};
              const stats = getEmployeeMonthStats(empRow, daysCount);
              const pod = podMap[emp.podId];
              const brandCodes = (emp.brandIds || [])
                .map((id) => brandMap[id]?.code)
                .filter(Boolean)
                .join(', ');

              return (
                <tr key={emp.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2 group-hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:group-hover:bg-slate-800/60">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeEmployeeFilter(emp.id);
                          onChangeRosterScope('employee');
                        }}
                        title="Open Employee-wise view"
                        className="truncate text-left font-medium text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                      >
                        {emp.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenAvailability(emp)}
                        title="Edit weekly offs, planned leaves & comp-offs"
                        aria-label={`Edit availability for ${emp.name}`}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                      >
                        <CalendarOff className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {emp.code} · {brandCodes || '—'} · {pod?.name || 'Unassigned'}
                    </p>
                  </td>

                  {daysArray.map((day) => {
                    const code = empRow[day] || 'OFF';
                    const hasConflict = Boolean(conflictCellMap[`${emp.id}:${day}`]?.length);
                    const isSelected =
                      selectedCell?.employeeId === emp.id && selectedCell?.day === day;
                    const weekend = isWeekendDay(activeMonth, day);
                    const hol = holidayMap[toIsoDate(activeMonth, day)];

                    return (
                      <td
                        key={day}
                        className={`p-1 text-center ${
                          hol
                            ? 'bg-rose-50/40 dark:bg-rose-950/20'
                            : weekend
                              ? 'bg-slate-50/70 dark:bg-slate-950/30'
                              : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedCell({
                              employeeId: emp.id,
                              day,
                              previousCode: code,
                              warnings: [],
                            })
                          }
                          title={`${emp.name} · Day ${day}: ${SHIFT_TYPES[code]?.label || code}${
                            hol ? ` (${hol.name})` : ''
                          }${hasConflict ? ' (Conflict)' : ''}`}
                          className={`relative inline-flex h-7 w-9 items-center justify-center rounded border font-mono text-[11px] font-semibold transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-blue-600 ${
                            SHIFT_TYPES[code]?.cellClass || SHIFT_TYPES.OFF.cellClass
                          } ${
                            isSelected
                              ? 'ring-2 ring-blue-600 ring-offset-1 dark:ring-offset-slate-900'
                              : ''
                          } ${hasConflict ? 'ring-2 ring-red-500' : ''}`}
                        >
                          {code}
                        </button>
                      </td>
                    );
                  })}

                  <td className="border-l border-slate-200 px-3 py-2 text-right font-mono font-semibold text-slate-800 tabular-nums dark:border-slate-800 dark:text-slate-200">
                    {stats.shifts}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                    {stats.hours}h
                  </td>
                </tr>
              );
            })}
          </tbody>

          <tfoot>
            <tr className="border-t border-slate-200 bg-slate-50 font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-300">
              <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950">
                {footerLabel}
              </td>
              {daysArray.map((day, idx) => {
                const count = footerTotals
                  ? footerTotals[idx]
                  : rows.filter((e) => SHIFT_TYPES[monthGrid[e.id]?.[day]]?.isWork).length;

                let isOperating = true;
                if (highlightProcessRule) {
                  const { effectiveRule, active } = highlightProcessRule;
                  if (active === false) isOperating = false;
                  else {
                    const iso = toIsoDate(activeMonth, day);
                    const dow = getWeekdayIndex(activeMonth, day);
                    const isHol = holidaySet.has(iso);
                    if (effectiveRule === 'except_holidays') isOperating = !isHol;
                    else if (effectiveRule === 'sundays_and_holidays_off') isOperating = dow !== 0 && !isHol;
                    else if (effectiveRule === 'weekdays_only') isOperating = dow !== 0 && dow !== 6 && !isHol;
                  }
                }

                const isShort =
                  minRequiredForFooter !== null && isOperating && count < minRequiredForFooter;

                return (
                  <td
                    key={day}
                    className={`px-1 py-2.5 text-center font-mono text-[11px] font-semibold tabular-nums ${
                      !isOperating
                        ? 'text-slate-400 dark:text-slate-600'
                        : isShort
                          ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                          : ''
                    }`}
                  >
                    {!isOperating
                      ? 'CL'
                      : minRequiredForFooter !== null
                        ? `${count}/${minRequiredForFooter}`
                        : count}
                  </td>
                );
              })}
              <td className="border-l border-slate-200 px-3 py-2.5 text-right font-mono text-xs tabular-nums dark:border-slate-800">
                —
              </td>
              <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">—</td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  // Calendar grid helper for Employee-wise view
  const employeeCalendarWeeks = useMemo(() => {
    if (!activeEmployee) return [];
    const firstDow = getWeekdayIndex(activeMonth, 1);
    const cells = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysCount; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);

    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [activeEmployee, activeMonth, daysCount]);

  return (
    <div className="space-y-4">
      {/* Main Controls Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => {
                  setSelectedCell(null);
                  onChangeMonth(-1);
                }}
                aria-label="Previous month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="month"
                value={activeMonth}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedCell(null);
                    onSelectMonthKey(e.target.value);
                  }
                }}
                aria-label="Select roster month"
                className="h-8 bg-transparent px-2 font-mono text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-200"
              />
              <button
                type="button"
                onClick={() => {
                  setSelectedCell(null);
                  onChangeMonth(1);
                }}
                aria-label="Next month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="relative min-w-[175px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter employee..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {rosterScope === 'pod' ? (
              <select
                value={podFilter}
                onChange={(e) => onChangePodFilter(e.target.value)}
                aria-label="Filter roster by pod"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="All">All Pods ({pods.length})</option>
                {pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : null}

            {rosterScope === 'brand' ? (
              <select
                value={brandFilter}
                onChange={(e) => onChangeBrandFilter(e.target.value)}
                aria-label="Filter roster by brand"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="All">All Brands ({brands.length})</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            ) : null}

            {rosterScope === 'process' ? (
              <select
                value={processFilter}
                onChange={(e) => onChangeProcessFilter(e.target.value)}
                aria-label="Filter roster by process"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="All">All Processes ({processes.length})</option>
                {processes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : null}

            {rosterScope === 'employee' ? (
              <select
                value={activeEmployeeId}
                onChange={(e) => {
                  setSelectedCell(null);
                  onChangeEmployeeFilter(e.target.value);
                }}
                aria-label="Select employee schedule"
                className="h-9 max-w-[240px] rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                {(searchFilteredEmployees.length > 0 ? searchFilteredEmployees : employees).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.code} · {e.name}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenHolidays}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Holidays ({publicHolidays.length})
            </button>

            <button
              type="button"
              onClick={() => setDayModalDay(1)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Day Breakdown
            </button>

            <button
              type="button"
              onClick={onValidateRoster}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Validate Schedule
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedCell(null);
                onGenerateFullRoster();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Generate Monthly Roster
            </button>

            <button
              type="button"
              onClick={handleExportCurrentScope}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* 5 Roster View Tabs + Shift Code Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {ROSTER_SCOPES.map((scope) => (
              <button
                key={scope.id}
                type="button"
                onClick={() => {
                  setSelectedCell(null);
                  onChangeRosterScope(scope.id);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  rosterScope === scope.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                }`}
              >
                {scope.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            {SHIFT_ORDER.map((code) => (
              <span key={code} className="inline-flex items-center gap-1">
                <span
                  className={`inline-flex h-5 w-7 items-center justify-center rounded border font-mono text-[10px] font-semibold ${SHIFT_TYPES[code].cellClass}`}
                >
                  {code}
                </span>
                <span className="hidden sm:inline">{SHIFT_TYPES[code].label}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Post-Generation Availability Change Impact Banner */}
      {availabilityImpact && availabilityImpact.monthKey === activeMonth ? (
        <div
          className={`rounded-xl border p-4 ${
            availabilityImpact.totalAffectedGapDays.length > 0 ||
            availabilityImpact.employeeConflictCount > 0
              ? 'border-red-200 bg-red-50/80 dark:border-red-900/70 dark:bg-red-950/30'
              : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/70 dark:bg-emerald-950/30'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              {availabilityImpact.totalAffectedGapDays.length > 0 ||
              availabilityImpact.employeeConflictCount > 0 ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Availability Updated: {availabilityImpact.employeeName} ({availabilityImpact.employeeCode})
                </p>
                {availabilityImpact.totalAffectedGapDays.length === 0 &&
                availabilityImpact.employeeConflictCount === 0 ? (
                  <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                    Roster synced for {formatMonthLabel(activeMonth)}. All assigned processes continue to meet minimum daily staffing requirements.
                  </p>
                ) : (
                  <div className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                    <p className="tabular-nums">
                      Detected{' '}
                      <strong>
                        {availabilityImpact.newlyAffectedGapDays.length} new coverage gap
                        {availabilityImpact.newlyAffectedGapDays.length === 1 ? '' : 's'}
                      </strong>{' '}
                      ({availabilityImpact.totalAffectedGapDays.length} total shortfall day
                      {availabilityImpact.totalAffectedGapDays.length === 1 ? '' : 's'} across assigned processes)
                      {availabilityImpact.employeeConflictCount > 0
                        ? ` · ${availabilityImpact.employeeConflictCount} employee schedule overlap conflict(s)`
                        : ''}
                      .
                    </p>
                    {availabilityImpact.gapDetails.slice(0, 5).map((g, i) => (
                      <p key={`${g.processId}-${g.day}-${i}`} className="font-mono text-[11px] tabular-nums">
                        {g.dateLabel} · {g.brandCode} {g.processName}: {g.workingCount}/{g.minRequired} staff ({g.reason})
                        {g.isNewGap ? ' [New Gap]' : ''}
                      </p>
                    ))}
                    {availabilityImpact.gapDetails.length > 5 ? (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        +{availabilityImpact.gapDetails.length - 5} more affected process days
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {availabilityImpact.gapDetails.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeProcessFilter(availabilityImpact.gapDetails[0].processId);
                      onChangeRosterScope('process');
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Inspect Process Gaps
                  </button>
                  <button
                    type="button"
                    onClick={onGenerateFullRoster}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                  >
                    Auto-Rebalance Month
                  </button>
                </>
              ) : null}
              {availabilityImpact.employeeConflictCount > 0 ? (
                <button
                  type="button"
                  onClick={onNavigateConflicts}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-700"
                >
                  Review Conflicts
                </button>
              ) : null}
              <button
                type="button"
                onClick={onDismissAvailabilityImpact}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Explicit Generation / Validation Report Banner */}
      {lastReport ? (
        <div
          className={`rounded-xl border p-4 ${
            lastReport.conflictCount === 0
              ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/70 dark:bg-emerald-950/30'
              : 'border-amber-200 bg-amber-50/80 dark:border-amber-900/70 dark:bg-amber-950/30'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {lastReport.conflictCount === 0 ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <div className="text-xs">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lastReport.actionLabel}: {formatMonthLabel(lastReport.monthKey)}
                </p>
                <p className="mt-0.5 text-slate-700 tabular-nums dark:text-slate-300">
                  {lastReport.employeesScheduled} employees evaluated ·{' '}
                  {lastReport.sufficientProcessDays} of {lastReport.totalOperatingProcessDays}{' '}
                  operating process-days meet minimum staffing ·{' '}
                  <strong>{lastReport.conflictCount} validation issue{lastReport.conflictCount === 1 ? '' : 's'}</strong>{' '}
                  ({lastReport.criticalCount} critical, {lastReport.warningCount} warnings).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {lastReport.conflictCount > 0 ? (
                <button
                  type="button"
                  onClick={onNavigateConflicts}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-700"
                >
                  Inspect {lastReport.conflictCount} Conflict{lastReport.conflictCount === 1 ? '' : 's'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={onDismissReport}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Inline Shift Picker + Live Change Validator */}
      {selectedCell && selectedEmployee ? (
        <div className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 dark:border-blue-900/70 dark:bg-blue-950/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Editing {selectedEmployee.name} ({selectedEmployee.code}) · Day {selectedCell.day} (
                {getWeekdayShort(activeMonth, selectedCell.day)})
                {holidayMap[toIsoDate(activeMonth, selectedCell.day)]
                  ? ` · Public Holiday: ${holidayMap[toIsoDate(activeMonth, selectedCell.day)].name}`
                  : ''}
              </p>
              <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                Process rule: {OPERATING_RULES[selectedContext?.effectiveRule]?.label || '365 Days'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SHIFT_ORDER.map((code) => {
                const current = monthGrid[selectedCell.employeeId]?.[selectedCell.day] || 'OFF';
                const isCurrent = current === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleApplyCellEdit(selectedEmployee, selectedCell.day, code)}
                    className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
                      isCurrent
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : SHIFT_TYPES[code].cellClass
                    }`}
                  >
                    {code} · {SHIFT_TYPES[code].label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onOpenAvailability(selectedEmployee)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <CalendarOff className="h-3.5 w-3.5" />
                Availability
              </button>

              {selectedCell.previousCode &&
              selectedCell.previousCode !== monthGrid[selectedCell.employeeId]?.[selectedCell.day] ? (
                <button
                  type="button"
                  onClick={() =>
                    handleApplyCellEdit(
                      selectedEmployee,
                      selectedCell.day,
                      selectedCell.previousCode
                    )
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Undo ({selectedCell.previousCode})
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="ml-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>

          {(selectedCell.warnings?.length > 0 || selectedCellConflicts.length > 0) ? (
            <div className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs dark:border-red-900/70 dark:bg-slate-900">
              <p className="inline-flex items-center gap-1.5 font-semibold text-red-700 dark:text-red-400">
                <ShieldAlert className="h-3.5 w-3.5" />
                Schedule Validation Warning
              </p>
              <ul className="mt-1 space-y-0.5 text-slate-700 dark:text-slate-300">
                {(selectedCell.warnings?.length ? selectedCell.warnings : selectedCellConflicts).map(
                  (item, idx) => (
                    <li key={idx}>
                      {item.title}: {item.reason || item.description}
                    </li>
                  )
                )}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* SCOPE 1: COMPANY-WIDE VIEW                                            */}
      {/* ===================================================================== */}
      {rosterScope === 'company' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Company-Wide Monthly Roster ({searchFilteredEmployees.length} employees)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any shift cell to edit and validate, or click any day column header to view daily working/off breakdown.
              </p>
            </div>
          </div>
          {renderMatrixTable({
            rows: searchFilteredEmployees,
            footerLabel: 'Company Working Headcount',
            footerTotals: companyDailyTotals,
          })}
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* SCOPE 2: POD-WISE VIEW                                                */}
      {/* ===================================================================== */}
      {rosterScope === 'pod' ? (
        <div className="space-y-4">
          {podGroups.map(({ pod, brand, process, lead, members, minRequired, procCoverage }) => {
            const podEffectiveRule = getEffectiveOperatingRule(process, brand);
            const podShortfallDays = procCoverage?.shortfallDays || 0;
            return (
              <section
                key={pod.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {brand?.name || 'Unassigned Brand'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{process?.name || 'Unassigned Process'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{OPERATING_RULES[podEffectiveRule]?.shortLabel}</span>
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {pod.name}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300">
                      Pod Lead: <strong className="text-slate-900 dark:text-slate-100">{lead?.name || 'Unassigned'}</strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Members: <strong className="font-mono text-slate-900 dark:text-slate-100">{members.length}</strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Min Req: <strong className="font-mono text-slate-900 dark:text-slate-100">{minRequired}/day</strong>
                    </span>
                    {podShortfallDays > 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {podShortfallDays} shortfall day{podShortfallDays === 1 ? '' : 's'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Compliant
                      </span>
                    )}
                  </div>
                </div>

                {renderMatrixTable({
                  rows: members,
                  footerLabel: `${pod.name} Active / Min`,
                  minRequiredForFooter: minRequired,
                  highlightProcessRule: {
                    effectiveRule: podEffectiveRule,
                    active: process?.status !== 'Paused',
                  },
                })}
              </section>
            );
          })}
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* SCOPE 3: BRAND-WISE VIEW                                              */}
      {/* ===================================================================== */}
      {rosterScope === 'brand' ? (
        <div className="space-y-4">
          {brandGroups.map(({ brand, employees: brandStaff, processes: brandProcs, crossTrainedCount }) => {
            const totalGapDays = brandProcs.reduce((acc, row) => acc + row.shortfallDays, 0);
            return (
              <section
                key={brand.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className="h-2.5 w-2.5 rounded-xs"
                        style={{ backgroundColor: brand.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {brand.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{OPERATING_RULES[brand.operatingRule || '365_days']?.label}</span>
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {brand.name}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300">
                      Assigned Staff: <strong className="font-mono text-slate-900 dark:text-slate-100">{brandStaff.length}</strong>
                    </span>
                    {crossTrainedCount > 0 ? (
                      <span className="text-slate-600 dark:text-slate-300">
                        Cross-Trained Multi-Brand: <strong className="font-mono text-slate-900 dark:text-slate-100">{crossTrainedCount}</strong>
                      </span>
                    ) : null}
                    <span className="text-slate-600 dark:text-slate-300">
                      Processes: <strong className="font-mono text-slate-900 dark:text-slate-100">{brandProcs.length}</strong>
                    </span>
                    {totalGapDays > 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {totalGapDays} process gap day{totalGapDays === 1 ? '' : 's'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        All Processes Covered
                      </span>
                    )}
                  </div>
                </div>

                {renderMatrixTable({
                  rows: brandStaff,
                  footerLabel: `${brand.code} Daily Active Staff`,
                })}

                {brandProcs.length > 0 ? (
                  <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/40">
                    <p className="mb-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Process Minimum Coverage Summary ({brand.name})
                    </p>
                    <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs tabular-nums">
                      {brandProcs.map((procRow) => (
                        <button
                          key={procRow.process.id}
                          type="button"
                          onClick={() => {
                            onChangeProcessFilter(procRow.process.id);
                            onChangeRosterScope('process');
                          }}
                          className="inline-flex items-center gap-1.5 text-left hover:underline"
                        >
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {procRow.process.name}:
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              procRow.shortfallDays > 0
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {procRow.sufficientDays}/{procRow.operatingDays} op. days met (Min {procRow.minRequired}/day)
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* SCOPE 4: PROCESS-WISE VIEW                                            */}
      {/* ===================================================================== */}
      {rosterScope === 'process' ? (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Process-Wise Daily Coverage Matrix
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Shows working vs. minimum required staff per operating day (CL = closed/holiday). Click a process row to view its assigned staff schedule below.
                </p>
              </div>
            </div>

            <div className="roster-scroll overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                    <th className="sticky left-0 z-10 min-w-[245px] border-r border-slate-200 bg-slate-50 px-4 py-2.5 font-medium dark:border-slate-800 dark:bg-slate-950">
                      Process · Brand · Min Req
                    </th>
                    {daysArray.map((day) => {
                      const hol = holidayMap[toIsoDate(activeMonth, day)];
                      return (
                        <th
                          key={day}
                          className={`min-w-[44px] p-0 text-center font-mono tabular-nums ${
                            hol ? 'bg-rose-50/90 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setDayModalDay(day)}
                            className="w-full px-1 py-2 hover:bg-blue-50/70 dark:hover:bg-blue-950/40"
                          >
                            <div className="text-[10px] font-normal opacity-75">
                              {hol ? 'HOL' : getWeekdayShort(activeMonth, day)}
                            </div>
                            <div className="text-xs font-semibold">{day}</div>
                          </button>
                        </th>
                      );
                    })}
                    <th className="min-w-[78px] border-l border-slate-200 bg-slate-50 px-3 py-2 text-right font-medium dark:border-slate-800 dark:bg-slate-950">
                      Sufficient
                    </th>
                    <th className="min-w-[64px] bg-slate-50 px-3 py-2 text-right font-medium dark:bg-slate-950">
                      Gaps
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredProcessCoverage.map((row) => {
                    const isFocused = focusedProcessRow?.process.id === row.process.id;
                    return (
                      <tr
                        key={row.process.id}
                        className={
                          isFocused
                            ? 'bg-blue-50/40 dark:bg-blue-950/20'
                            : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/30'
                        }
                      >
                        <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
                          <button
                            type="button"
                            onClick={() => onChangeProcessFilter(row.process.id)}
                            className="truncate text-left font-medium text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                          >
                            {row.process.name}
                          </button>
                          <p className="truncate text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            {row.brand?.code || '—'} · {OPERATING_RULES[row.effectiveRule]?.shortLabel} · Min{' '}
                            {row.minRequired}/day ({row.assignedCount} assigned)
                          </p>
                        </td>

                        {row.days.map((dInfo) => (
                          <td key={dInfo.day} className="p-1 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                onChangeProcessFilter(row.process.id);
                                setDayModalDay(dInfo.day);
                              }}
                              title={`${row.process.name} · Day ${dInfo.day}: ${
                                dInfo.isOperating
                                  ? `${dInfo.workingCount} working / ${dInfo.minRequired} required`
                                  : 'Non-operating day'
                              }`}
                              className={`inline-flex h-7 w-10 items-center justify-center rounded border font-mono text-[11px] font-semibold tabular-nums ${
                                !dInfo.isOperating
                                  ? 'border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500'
                                  : dInfo.isSufficient
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : 'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                              }`}
                            >
                              {dInfo.isOperating ? `${dInfo.workingCount}/${dInfo.minRequired}` : 'CL'}
                            </button>
                          </td>
                        ))}

                        <td className="border-l border-slate-200 px-3 py-2 text-right font-mono font-semibold text-emerald-700 tabular-nums dark:border-slate-800 dark:text-emerald-400">
                          {row.sufficientDays}/{row.operatingDays}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-semibold tabular-nums ${
                            row.shortfallDays > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {row.shortfallDays}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {focusedProcessRow ? (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Assigned Staff Roster — {focusedProcessRow.process.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {focusedProcessRow.brand?.name || '—'} · Minimum {focusedProcessRow.minRequired} staff/day ·{' '}
                    {focusedProcessRow.shortfallDays} gap day(s) in {formatMonthLabel(activeMonth)}
                  </p>
                </div>
                {processFilter !== 'All' ? (
                  <button
                    type="button"
                    onClick={() => onChangeProcessFilter('All')}
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Show All Processes
                  </button>
                ) : null}
              </div>

              {renderMatrixTable({
                rows: focusedProcessStaff,
                footerLabel: `${focusedProcessRow.process.name} Active / Min`,
                minRequiredForFooter: focusedProcessRow.minRequired,
                highlightProcessRule: {
                  effectiveRule: focusedProcessRow.effectiveRule,
                  active: focusedProcessRow.process.status !== 'Paused',
                },
              })}
            </section>
          ) : null}
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* SCOPE 5: EMPLOYEE-WISE VIEW                                           */}
      {/* ===================================================================== */}
      {rosterScope === 'employee' && activeEmployee ? (
        (() => {
          const empRow = monthGrid[activeEmployee.id] || {};
          const stats = getEmployeeMonthStats(empRow, daysCount);
          const ctx = getEmployeePrimaryContext(activeEmployee, brands, processes, pods);
          const empBrandNames = (activeEmployee.brandIds || [])
            .map((id) => brandMap[id]?.name)
            .filter(Boolean)
            .join(', ');
          const empProcessNames = (activeEmployee.processIds || [])
            .map((id) => processMap[id]?.name)
            .filter(Boolean)
            .join(', ');
          const empConflicts = conflicts.filter((c) => c.employeeId === activeEmployee.id);

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {activeEmployee.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeEmployee.role}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ctx.pod?.name || 'Unassigned Pod'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeEmployee.status}</span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {activeEmployee.name} — {formatMonthLabel(activeMonth)}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Brands: {empBrandNames || 'None'} · Processes: {empProcessNames || 'None'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenAvailability(activeEmployee)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
                  >
                    <CalendarOff className="h-3.5 w-3.5" />
                    Change Availability
                  </button>
                </div>
              </div>

              {/* Employee Monthly Metrics Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Working Shifts</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {stats.shifts}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Scheduled Hours</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {stats.hours}h
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Weekly Offs</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {stats.offDays}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Planned Leaves</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                    {stats.leaveDays}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Comp-Offs</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-teal-700 tabular-nums dark:text-teal-400">
                    {stats.compOffDays}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Profile Conflicts</p>
                  <p
                    className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                      empConflicts.length > 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {empConflicts.length}
                  </p>
                </div>
              </div>

              {/* Monthly Calendar Grid for Selected Employee */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                  {WEEKDAY_HEADERS.map((wd) => (
                    <div key={wd} className="py-2.5">
                      {wd}
                    </div>
                  ))}
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {employeeCalendarWeeks.map((week, wIdx) => (
                    <div key={wIdx} className="grid grid-cols-7 divide-x divide-slate-200 dark:divide-slate-800">
                      {week.map((day, dIdx) => {
                        if (!day) {
                          return (
                            <div
                              key={`empty-${wIdx}-${dIdx}`}
                              className="min-h-[86px] bg-slate-50/50 dark:bg-slate-950/30"
                            />
                          );
                        }
                        const code = empRow[day] || 'OFF';
                        const iso = toIsoDate(activeMonth, day);
                        const dow = getWeekdayIndex(activeMonth, day);
                        const hol = holidayMap[iso];
                        const isPersonalOff = (activeEmployee.weeklyOffDays || []).includes(dow);
                        const isLeave = (activeEmployee.plannedLeaves || []).includes(iso);
                        const isComp = (activeEmployee.approvedCompOffs || []).includes(iso);
                        const cellConflicts = conflictCellMap[`${activeEmployee.id}:${day}`] || [];
                        const isSelected =
                          selectedCell?.employeeId === activeEmployee.id && selectedCell?.day === day;

                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() =>
                              setSelectedCell({
                                employeeId: activeEmployee.id,
                                day,
                                previousCode: code,
                                warnings: [],
                              })
                            }
                            className={`flex min-h-[88px] flex-col justify-between p-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                              isSelected ? 'ring-2 ring-inset ring-blue-600' : ''
                            } ${
                              cellConflicts.length > 0 ? 'bg-red-50/40 dark:bg-red-950/20' : ''
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-1">
                              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                                {day}
                              </span>
                              {cellConflicts.length > 0 ? (
                                <ShieldAlert className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                              ) : hol ? (
                                <span className="truncate text-[10px] font-medium text-rose-600 dark:text-rose-400">
                                  {hol.name}
                                </span>
                              ) : isPersonalOff ? (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500">
                                  Weekly Off
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-1">
                              <span
                                className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs font-semibold ${
                                  SHIFT_TYPES[code]?.cellClass || SHIFT_TYPES.OFF.cellClass
                                }`}
                              >
                                {code}
                              </span>
                              <span className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                {isLeave
                                  ? 'Leave'
                                  : isComp
                                    ? 'Comp-Off'
                                    : SHIFT_TYPES[code]?.label}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()
      ) : null}

      {/* Day Breakdown Modal (Triggered by clicking any Day header or Day Breakdown button) */}
      <Modal
        isOpen={Boolean(dayModalDay && dayBreakdown)}
        onClose={() => setDayModalDay(null)}
        title={
          dayBreakdown
            ? `Day ${dayBreakdown.day} (${dayBreakdown.weekday}) — ${formatMonthLabel(activeMonth)}`
            : ''
        }
        subtitle={
          dayBreakdown
            ? `${dayBreakdown.totalWorking} working · ${dayBreakdown.totalUnavailable} off / leave / closed${
                dayBreakdown.holiday ? ` · Public Holiday: ${dayBreakdown.holiday.name}` : ''
              }`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {dayBreakdown ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={dayBreakdown.day <= 1}
                  onClick={() => setDayModalDay((d) => Math.max(1, d - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  value={dayBreakdown.day}
                  onChange={(e) => setDayModalDay(Number(e.target.value))}
                  aria-label="Select day of month"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {daysArray.map((d) => (
                    <option key={d} value={d}>
                      Day {d} ({getWeekdayShort(activeMonth, d)})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={dayBreakdown.day >= daysCount}
                  onClick={() => setDayModalDay((d) => Math.min(daysCount, d + 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Working Today */}
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Working Today ({dayBreakdown.totalWorking})
                </h4>
                <div className="mt-3 space-y-3">
                  {['M', 'A', 'N'].map((shiftCode) => {
                    const list = dayBreakdown.working[shiftCode];
                    return (
                      <div key={shiftCode}>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {SHIFT_TYPES[shiftCode].label} ({shiftCode}) · {list.length}
                        </p>
                        {list.length === 0 ? (
                          <p className="mt-1 text-xs text-slate-400">None</p>
                        ) : (
                          <ul className="mt-1 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                            {list.map((item) => (
                              <li key={item.employee.id} className="flex items-center justify-between py-1">
                                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                  {item.employee.name}
                                </span>
                                <span className="ml-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                  {item.brandCodes}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Off & Unavailable */}
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Off &amp; Unavailable ({dayBreakdown.totalUnavailable})
                </h4>
                <div className="mt-3 space-y-3">
                  {['OFF', 'LV', 'CO', 'HOL'].map((code) => {
                    const list = dayBreakdown.unavailable[code];
                    if (list.length === 0) return null;
                    return (
                      <div key={code}>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {SHIFT_TYPES[code].label} ({code}) · {list.length}
                        </p>
                        <ul className="mt-1 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                          {list.map((item) => (
                            <li key={item.employee.id} className="flex items-center justify-between py-1">
                              <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                {item.employee.name}
                              </span>
                              <span className="ml-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                {item.employee.code}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Process Coverage Status */}
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Process Coverage Status
                </h4>
                <ul className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {dayBreakdown.processStatuses.map((ps) => (
                    <li key={ps.process.id} className="flex items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {ps.process.name}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {ps.brand?.code || '—'} · {OPERATING_RULES[ps.effectiveRule]?.shortLabel}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        {!ps.isOperating ? (
                          <span className="text-slate-400 dark:text-slate-500">Closed</span>
                        ) : ps.isSufficient ? (
                          <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {ps.workingCount}/{ps.minRequired}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono font-semibold text-red-600 tabular-nums dark:text-red-400">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {ps.workingCount}/{ps.minRequired} Gap
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
