import { SHIFT_TYPES } from '../data/seedData.js';

export function parseMonthKey(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y, month: m };
}

export function formatMonthKey(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function toIsoDate(monthKey, day) {
  return `${monthKey}-${String(day).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey, delta) {
  const { year, month } = parseMonthKey(monthKey);
  const date = new Date(year, month - 1 + delta, 1);
  return formatMonthKey(date.getFullYear(), date.getMonth() + 1);
}

export function formatMonthLabel(monthKey) {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function getDaysInMonth(monthKey) {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(year, month, 0).getDate();
}

export function getWeekdayIndex(monthKey, day) {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(year, month - 1, day).getDay();
}

export function getWeekdayShort(monthKey, day) {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    weekday: 'short',
  });
}

export function isWeekendDay(monthKey, day) {
  const dow = getWeekdayIndex(monthKey, day);
  return dow === 0 || dow === 6;
}

export function getEffectiveOperatingRule(process, brand) {
  if (process?.operatingRule && process.operatingRule !== 'inherit') {
    return process.operatingRule;
  }
  return brand?.operatingRule || '365_days';
}

export function isDateOperatingForRule(monthKey, day, ruleId, holidayDateSet) {
  const iso = toIsoDate(monthKey, day);
  const dow = getWeekdayIndex(monthKey, day);
  const isHoliday = holidayDateSet.has(iso);

  switch (ruleId) {
    case '365_days':
      return true;
    case 'except_holidays':
      return !isHoliday;
    case 'sundays_and_holidays_off':
      return dow !== 0 && !isHoliday;
    case 'weekdays_only':
      return dow !== 0 && dow !== 6 && !isHoliday;
    default:
      return true;
  }
}

export function getEmployeePrimaryContext(emp, brands, processes, pods) {
  const pod = pods.find((p) => p.id === emp.podId);
  const procId = pod?.processId || emp.processIds?.[0];
  const brandId = pod?.brandId || emp.brandIds?.[0];
  const process = processes.find((p) => p.id === procId);
  const brand = brands.find((b) => b.id === brandId);
  const effectiveRule = getEffectiveOperatingRule(process, brand);
  return { pod, process, brand, effectiveRule };
}

export function getEmployeesForProcess(processId, employees, pods) {
  const processPodIds = new Set(pods.filter((p) => p.processId === processId).map((p) => p.id));
  return employees.filter(
    (emp) => (emp.processIds || []).includes(processId) || (emp.podId && processPodIds.has(emp.podId))
  );
}

function buildDefaultShiftForDay(emp, monthKey, day, effectiveRule, holidayDateSet, podDefaultShift) {
  const iso = toIsoDate(monthKey, day);
  const dow = getWeekdayIndex(monthKey, day);

  if (emp.status === 'On Leave') return 'LV';
  if (emp.status === 'Inactive') return 'OFF';
  if ((emp.plannedLeaves || []).includes(iso)) return 'LV';
  if ((emp.approvedCompOffs || []).includes(iso)) return 'CO';
  if (!isDateOperatingForRule(monthKey, day, effectiveRule, holidayDateSet)) return 'HOL';
  if ((emp.weeklyOffDays || [0, 6]).includes(dow)) return 'OFF';

  return emp.preferredShift || podDefaultShift || 'M';
}

export function syncEmployeeAvailabilityInGrid(
  monthKey,
  prevEmp,
  nextEmp,
  monthGrid,
  brands = [],
  processes = [],
  pods = [],
  publicHolidays = []
) {
  const daysCount = getDaysInMonth(monthKey);
  const holidayDateSet = new Set(publicHolidays.map((h) => h.date));
  const { pod, effectiveRule } = getEmployeePrimaryContext(nextEmp, brands, processes, pods);
  const existingRow = { ...(monthGrid[nextEmp.id] || {}) };
  const nextRow = {};

  const prevLeaveSet = new Set(prevEmp?.plannedLeaves || []);
  const prevCompSet = new Set(prevEmp?.approvedCompOffs || []);
  const prevOffSet = new Set(prevEmp?.weeklyOffDays || []);

  const nextLeaveSet = new Set(nextEmp.plannedLeaves || []);
  const nextCompSet = new Set(nextEmp.approvedCompOffs || []);
  const nextOffSet = new Set(nextEmp.weeklyOffDays || []);

  for (let d = 1; d <= daysCount; d++) {
    const iso = toIsoDate(monthKey, d);
    const dow = getWeekdayIndex(monthKey, d);
    const prevCode = existingRow[d];
    const isOperating = isDateOperatingForRule(monthKey, d, effectiveRule, holidayDateSet);

    if (nextEmp.status === 'On Leave') {
      nextRow[d] = 'LV';
    } else if (nextEmp.status === 'Inactive') {
      nextRow[d] = 'OFF';
    } else if (nextLeaveSet.has(iso)) {
      nextRow[d] = 'LV';
    } else if (nextCompSet.has(iso)) {
      nextRow[d] = 'CO';
    } else if (!isOperating) {
      nextRow[d] = 'HOL';
    } else if (nextOffSet.has(dow)) {
      nextRow[d] = 'OFF';
    } else {
      // Employee is now available on this day. Restore preferred shift if previously blocked by old availability.
      const wasBlockedByOldAvailability =
        prevCode === 'LV' ||
        prevCode === 'CO' ||
        (prevCode === 'OFF' && prevOffSet.has(dow)) ||
        prevLeaveSet.has(iso) ||
        prevCompSet.has(iso) ||
        !prevCode;

      if (wasBlockedByOldAvailability || prevEmp?.status === 'On Leave' || prevEmp?.status === 'Inactive') {
        nextRow[d] = nextEmp.preferredShift || pod?.defaultShift || 'M';
      } else {
        nextRow[d] = prevCode;
      }
    }
  }

  return {
    ...monthGrid,
    [nextEmp.id]: nextRow,
  };
}

export function analyzeAvailabilityChangeImpact({
  employee,
  monthKey,
  beforeGrid,
  afterGrid,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = [],
  syncToRoster = true,
}) {
  const daysCount = getDaysInMonth(monthKey);
  const { year, month } = parseMonthKey(monthKey);
  const monthShort = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short' });
  const brandMap = Object.fromEntries(brands.map((b) => [b.id, b]));
  const podMap = Object.fromEntries(pods.map((p) => [p.id, p]));
  const holidayDateSet = new Set(publicHolidays.map((h) => h.date));

  const empPod = podMap[employee.podId];
  const affectedProcessIds = Array.from(
    new Set([...(employee.processIds || []), ...(empPod?.processId ? [empPod.processId] : [])])
  );

  const newlyAffectedGapDays = [];
  const totalAffectedGapDays = [];
  const gapDetails = [];

  affectedProcessIds.forEach((procId) => {
    const proc = processes.find((p) => p.id === procId);
    if (!proc || proc.status !== 'Active') return;
    const brand = brandMap[proc.brandId];
    const effectiveRule = getEffectiveOperatingRule(proc, brand);
    const minRequired = Math.max(1, Number(proc.minStaffPerDay || 1));
    const procStaff = getEmployeesForProcess(proc.id, employees, pods);
    const procPod = pods.find((p) => p.processId === proc.id);

    for (let d = 1; d <= daysCount; d++) {
      if (!isDateOperatingForRule(monthKey, d, effectiveRule, holidayDateSet)) continue;

      const beforeWorking = procStaff.filter((m) =>
        Boolean(SHIFT_TYPES[beforeGrid[m.id]?.[d]]?.isWork)
      ).length;
      const afterWorking = procStaff.filter((m) =>
        Boolean(SHIFT_TYPES[afterGrid[m.id]?.[d]]?.isWork)
      ).length;

      if (afterWorking < minRequired) {
        const isNewGap = beforeWorking >= minRequired;
        const empAfterCode = afterGrid[employee.id]?.[d] || 'OFF';
        const reason =
          empAfterCode === 'LV'
            ? `${employee.name} on Planned Leave`
            : empAfterCode === 'CO'
              ? `${employee.name} on Approved Comp-Off`
              : empAfterCode === 'OFF'
                ? `${employee.name} on Weekly Off`
                : 'Below process minimum coverage';

        const detail = {
          processId: proc.id,
          processName: proc.name,
          brandId: brand?.id || '',
          brandName: brand?.name || 'Unassigned',
          brandCode: brand?.code || '',
          podId: procPod?.id || employee.podId || '',
          day: d,
          iso: toIsoDate(monthKey, d),
          dateLabel: `${monthShort} ${d}`,
          workingCount: afterWorking,
          minRequired,
          isNewGap,
          reason,
        };

        gapDetails.push(detail);
        totalAffectedGapDays.push(detail);
        if (isNewGap) {
          newlyAffectedGapDays.push(detail);
        }
      }
    }
  });

  const allConflictsAfter = detectRosterConflicts(
    monthKey,
    afterGrid,
    employees,
    brands,
    processes,
    pods,
    publicHolidays
  );
  const employeeConflictsAfter = allConflictsAfter.filter((c) => c.employeeId === employee.id);

  return {
    employeeId: employee.id,
    employeeName: employee.name,
    employeeCode: employee.code,
    monthKey,
    syncToRoster,
    newlyAffectedGapDays,
    totalAffectedGapDays,
    employeeConflictCount: employeeConflictsAfter.length,
    gapDetails: gapDetails.sort((a, b) => Number(b.isNewGap) - Number(a.isNewGap) || a.day - b.day),
    updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

export function getOrBuildMonthGrid(
  rosterByMonth,
  monthKey,
  employees,
  brands = [],
  processes = [],
  pods = [],
  publicHolidays = []
) {
  const daysCount = getDaysInMonth(monthKey);
  const existing = rosterByMonth[monthKey] || {};
  const holidayDateSet = new Set(publicHolidays.map((h) => h.date));
  const grid = {};

  employees.forEach((emp) => {
    const empRow = existing[emp.id] ? { ...existing[emp.id] } : {};
    const { pod, effectiveRule } = getEmployeePrimaryContext(emp, brands, processes, pods);

    for (let d = 1; d <= daysCount; d++) {
      if (!empRow[d] || !SHIFT_TYPES[empRow[d]]) {
        empRow[d] = buildDefaultShiftForDay(
          emp,
          monthKey,
          d,
          effectiveRule,
          holidayDateSet,
          pod?.defaultShift
        );
      }
    }
    grid[emp.id] = empRow;
  });

  return grid;
}

export function generateBalancedMonthRoster(
  monthKey,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = [],
  targetEmployeeIds = null,
  existingGrid = null
) {
  const daysCount = getDaysInMonth(monthKey);
  const targetSet = targetEmployeeIds ? new Set(targetEmployeeIds) : null;
  const holidayDateSet = new Set(publicHolidays.map((h) => h.date));
  const brandMap = Object.fromEntries(brands.map((b) => [b.id, b]));
  const podMap = Object.fromEntries(pods.map((p) => [p.id, p]));

  const grid = existingGrid ? { ...existingGrid } : {};

  // Pass 1: Respect all availability, leaves, comp-offs, operating rules, and weekly offs
  employees.forEach((emp) => {
    if (targetSet && !targetSet.has(emp.id)) {
      if (!grid[emp.id]) {
        const { pod, effectiveRule } = getEmployeePrimaryContext(emp, brands, processes, pods);
        const fallback = {};
        for (let d = 1; d <= daysCount; d++) {
          fallback[d] = buildDefaultShiftForDay(
            emp,
            monthKey,
            d,
            effectiveRule,
            holidayDateSet,
            pod?.defaultShift
          );
        }
        grid[emp.id] = fallback;
      }
      return;
    }

    const row = {};
    const { pod, effectiveRule } = getEmployeePrimaryContext(emp, brands, processes, pods);
    for (let d = 1; d <= daysCount; d++) {
      row[d] = buildDefaultShiftForDay(
        emp,
        monthKey,
        d,
        effectiveRule,
        holidayDateSet,
        pod?.defaultShift
      );
    }
    grid[emp.id] = row;
  });

  // Pass 2: Intelligent coverage swap for processes with minimum staffing shortfalls
  // Only swaps an OFF day with a surplus operating day within the same week (never overrides LV, CO, or HOL)
  processes.forEach((proc) => {
    if (proc.status !== 'Active') return;
    const brand = brandMap[proc.brandId];
    const effectiveRule = getEffectiveOperatingRule(proc, brand);
    const minReq = Math.max(1, Number(proc.minStaffPerDay || 1));
    const procEmployees = getEmployeesForProcess(proc.id, employees, pods).filter(
      (e) => e.status === 'Active' && (!targetSet || targetSet.has(e.id))
    );

    if (procEmployees.length < minReq) return;

    for (let d = 1; d <= daysCount; d++) {
      if (!isDateOperatingForRule(monthKey, d, effectiveRule, holidayDateSet)) continue;
      const iso = toIsoDate(monthKey, d);

      const workingNow = procEmployees.filter((e) => SHIFT_TYPES[grid[e.id]?.[d]]?.isWork);
      if (workingNow.length >= minReq) continue;

      let needed = minReq - workingNow.length;
      const weekStart = Math.floor((d - 1) / 7) * 7 + 1;
      const weekEnd = Math.min(daysCount, weekStart + 6);

      for (const candidate of procEmployees) {
        if (needed <= 0) break;
        if (grid[candidate.id]?.[d] !== 'OFF') continue;
        if ((candidate.plannedLeaves || []).includes(iso)) continue;
        if ((candidate.approvedCompOffs || []).includes(iso)) continue;

        const pod = podMap[candidate.podId];
        const candidateShift = candidate.preferredShift || pod?.defaultShift || 'M';
        // Avoid N -> M turnaround
        if (d > 1 && grid[candidate.id]?.[d - 1] === 'N' && candidateShift === 'M') continue;
        if (d < daysCount && candidateShift === 'N' && grid[candidate.id]?.[d + 1] === 'M') continue;

        // Look for a surplus day in the same week where candidate is working and process has > minReq
        let surplusDay = null;
        for (let sd = weekStart; sd <= weekEnd; sd++) {
          if (sd === d) continue;
          if (!SHIFT_TYPES[grid[candidate.id]?.[sd]]?.isWork) continue;
          const sdWorking = procEmployees.filter((e) => SHIFT_TYPES[grid[e.id]?.[sd]]?.isWork).length;
          if (sdWorking > minReq) {
            surplusDay = sd;
            break;
          }
        }

        if (surplusDay) {
          grid[candidate.id] = {
            ...grid[candidate.id],
            [d]: candidateShift,
            [surplusDay]: 'OFF',
          };
          needed -= 1;
        }
      }
    }
  });

  return grid;
}

export function buildRosterReport(
  monthKey,
  grid,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = [],
  employeesEvaluated = null
) {
  const conflicts = detectRosterConflicts(
    monthKey,
    grid,
    employees,
    brands,
    processes,
    pods,
    publicHolidays
  );

  const processCoverage = getProcessDailyCoverage(
    monthKey,
    grid,
    employees,
    brands,
    processes,
    pods,
    publicHolidays
  );

  let totalOperatingProcessDays = 0;
  let sufficientProcessDays = 0;
  processCoverage.forEach((procRow) => {
    procRow.days.forEach((dayInfo) => {
      if (dayInfo.isOperating) {
        totalOperatingProcessDays += 1;
        if (dayInfo.isSufficient) sufficientProcessDays += 1;
      }
    });
  });

  return {
    conflicts,
    report: {
      monthKey,
      employeesScheduled: employeesEvaluated ?? employees.length,
      totalOperatingProcessDays,
      sufficientProcessDays,
      insufficientProcessDays: totalOperatingProcessDays - sufficientProcessDays,
      conflictCount: conflicts.length,
      criticalCount: conflicts.filter((c) => c.severity === 'critical').length,
      warningCount: conflicts.filter((c) => c.severity === 'warning').length,
      generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  };
}

export function generateMonthlyRosterWithReport(
  monthKey,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = [],
  targetEmployeeIds = null,
  existingGrid = null
) {
  const grid = generateBalancedMonthRoster(
    monthKey,
    employees,
    brands,
    processes,
    pods,
    publicHolidays,
    targetEmployeeIds,
    existingGrid
  );

  const { conflicts, report } = buildRosterReport(
    monthKey,
    grid,
    employees,
    brands,
    processes,
    pods,
    publicHolidays,
    targetEmployeeIds ? targetEmployeeIds.length : employees.length
  );

  return {
    grid,
    conflicts,
    report,
  };
}

export function getProcessDailyCoverage(
  monthKey,
  monthGrid,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = []
) {
  const daysCount = getDaysInMonth(monthKey);
  const brandMap = Object.fromEntries(brands.map((b) => [b.id, b]));
  const holidayDateSet = new Set(publicHolidays.map((h) => h.date));

  return processes.map((proc) => {
    const brand = brandMap[proc.brandId];
    const effectiveRule = getEffectiveOperatingRule(proc, brand);
    const minRequired = Math.max(1, Number(proc.minStaffPerDay || 1));
    const assignedEmployees = getEmployeesForProcess(proc.id, employees, pods);

    const days = [];
    let operatingDays = 0;
    let sufficientDays = 0;

    for (let d = 1; d <= daysCount; d++) {
      const isOperating =
        proc.status === 'Active' &&
        isDateOperatingForRule(monthKey, d, effectiveRule, holidayDateSet);

      const working = assignedEmployees.filter((emp) =>
        Boolean(SHIFT_TYPES[monthGrid[emp.id]?.[d]]?.isWork)
      );
      const isSufficient = !isOperating || working.length >= minRequired;

      if (isOperating) {
        operatingDays += 1;
        if (isSufficient) sufficientDays += 1;
      }

      days.push({
        day: d,
        isOperating,
        workingCount: working.length,
        minRequired,
        isSufficient,
        gap: isOperating ? Math.max(0, minRequired - working.length) : 0,
      });
    }

    return {
      process: proc,
      brand,
      effectiveRule,
      minRequired,
      assignedCount: assignedEmployees.length,
      operatingDays,
      sufficientDays,
      shortfallDays: operatingDays - sufficientDays,
      days,
    };
  });
}

export function getDayBreakdown(
  monthKey,
  day,
  monthGrid,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = []
) {
  const brandMap = Object.fromEntries(brands.map((b) => [b.id, b]));
  const podMap = Object.fromEntries(pods.map((p) => [p.id, p]));
  const holidayDateSet = new Set(publicHolidays.map((h) => h.date));
  const holiday = publicHolidays.find((h) => h.date === toIsoDate(monthKey, day)) || null;

  const working = { M: [], A: [], N: [] };
  const unavailable = { OFF: [], LV: [], CO: [], HOL: [] };

  employees.forEach((emp) => {
    const code = monthGrid[emp.id]?.[day] || 'OFF';
    const item = {
      employee: emp,
      podName: podMap[emp.podId]?.name || 'Unassigned',
      brandCodes: (emp.brandIds || []).map((id) => brandMap[id]?.code).filter(Boolean).join(', '),
      code,
    };

    if (code === 'M' || code === 'A' || code === 'N') {
      working[code].push(item);
    } else if (unavailable[code]) {
      unavailable[code].push(item);
    } else {
      unavailable.OFF.push(item);
    }
  });

  const processStatuses = processes.map((proc) => {
    const brand = brandMap[proc.brandId];
    const effectiveRule = getEffectiveOperatingRule(proc, brand);
    const isOperating =
      proc.status === 'Active' &&
      isDateOperatingForRule(monthKey, day, effectiveRule, holidayDateSet);
    const minRequired = Math.max(1, Number(proc.minStaffPerDay || 1));
    const assigned = getEmployeesForProcess(proc.id, employees, pods);
    const workingStaff = assigned.filter((emp) =>
      Boolean(SHIFT_TYPES[monthGrid[emp.id]?.[day]]?.isWork)
    );

    return {
      process: proc,
      brand,
      effectiveRule,
      isOperating,
      minRequired,
      workingCount: workingStaff.length,
      assignedCount: assigned.length,
      isSufficient: !isOperating || workingStaff.length >= minRequired,
    };
  });

  return {
    day,
    iso: toIsoDate(monthKey, day),
    weekday: getWeekdayShort(monthKey, day),
    holiday,
    working,
    totalWorking: working.M.length + working.A.length + working.N.length,
    unavailable,
    totalUnavailable:
      unavailable.OFF.length +
      unavailable.LV.length +
      unavailable.CO.length +
      unavailable.HOL.length,
    processStatuses,
  };
}

export function validateSingleShiftEdit(
  emp,
  monthKey,
  day,
  proposedCode,
  monthGrid,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = []
) {
  if (!emp) return [];
  const { year, month } = parseMonthKey(monthKey);
  const monthShort = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short' });
  const holidayMap = Object.fromEntries(publicHolidays.map((h) => [h.date, h]));
  const holidayDateSet = new Set(publicHolidays.map((h) => h.date));
  const iso = toIsoDate(monthKey, day);
  const dow = getWeekdayIndex(monthKey, day);
  const daysCount = getDaysInMonth(monthKey);
  const { process, brand, effectiveRule } = getEmployeePrimaryContext(emp, brands, processes, pods);

  const warnings = [];
  const isProposedWork = Boolean(SHIFT_TYPES[proposedCode]?.isWork);
  const empRow = monthGrid[emp.id] || {};

  if (isProposedWork) {
    if (emp.status === 'On Leave' || emp.status === 'Inactive') {
      warnings.push({
        severity: 'critical',
        title: `Employee is marked ${emp.status}`,
        reason: `${emp.name} is currently "${emp.status}" in the directory and should not be assigned a ${SHIFT_TYPES[proposedCode].label} shift.`,
      });
    }
    if ((emp.plannedLeaves || []).includes(iso)) {
      warnings.push({
        severity: 'critical',
        title: 'Planned Leave conflict',
        reason: `${emp.name} has an approved planned leave on ${monthShort} ${day} (${iso}).`,
      });
    }
    if ((emp.approvedCompOffs || []).includes(iso)) {
      warnings.push({
        severity: 'critical',
        title: 'Approved Comp-Off conflict',
        reason: `${emp.name} has an approved comp-off on ${monthShort} ${day} (${iso}).`,
      });
    }
    if (!isDateOperatingForRule(monthKey, day, effectiveRule, holidayDateSet)) {
      const hol = holidayMap[iso];
      warnings.push({
        severity: 'warning',
        title: 'Non-operating day for brand/process',
        reason: `${process?.name || brand?.name || 'This process'} is closed on ${monthShort} ${day}${
          hol ? ` (${hol.name})` : ''
        }.`,
      });
    }
    if ((emp.weeklyOffDays || []).includes(dow)) {
      warnings.push({
        severity: 'warning',
        title: 'Employee weekly off day',
        reason: `${getWeekdayShort(monthKey, day)} (${monthShort} ${day}) is configured as a weekly off for ${emp.name}.`,
      });
    }
    if (day > 1 && empRow[day - 1] === 'N' && proposedCode === 'M') {
      warnings.push({
        severity: 'critical',
        title: 'Unsafe Night → Morning turnaround',
        reason: `${emp.name} works Night on ${monthShort} ${day - 1} ending at 06:00, leaving zero rest before Morning shift.`,
      });
    }
    if (day < daysCount && proposedCode === 'N' && empRow[day + 1] === 'M') {
      warnings.push({
        severity: 'critical',
        title: 'Unsafe Night → Morning turnaround',
        reason: `${emp.name} is already scheduled Morning on ${monthShort} ${day + 1}, which conflicts with Night on ${monthShort} ${day}.`,
      });
    }
  } else {
    // Switching away from work -> check if any assigned active process drops below minimum staffing
    const brandMap = Object.fromEntries(brands.map((b) => [b.id, b]));
    const empPods = pods.filter((p) => p.id === emp.podId).map((p) => p.processId);
    const affectedProcessIds = Array.from(new Set([...(emp.processIds || []), ...empPods]));

    affectedProcessIds.forEach((procId) => {
      const proc = processes.find((p) => p.id === procId);
      if (!proc || proc.status !== 'Active') return;
      const procBrand = brandMap[proc.brandId];
      const procRule = getEffectiveOperatingRule(proc, procBrand);
      if (!isDateOperatingForRule(monthKey, day, procRule, holidayDateSet)) return;

      const minReq = Math.max(1, Number(proc.minStaffPerDay || 1));
      const procStaff = getEmployeesForProcess(proc.id, employees, pods);
      const workingCountAfter = procStaff.filter((member) => {
        const code = member.id === emp.id ? proposedCode : monthGrid[member.id]?.[day];
        return Boolean(SHIFT_TYPES[code]?.isWork);
      }).length;

      if (workingCountAfter < minReq) {
        warnings.push({
          severity: 'warning',
          title: `Insufficient coverage for ${proc.name}`,
          reason: `Setting ${emp.name} to ${proposedCode} leaves ${workingCountAfter} of ${minReq} minimum required staff on ${monthShort} ${day}.`,
        });
      }
    });
  }

  return warnings;
}

export function detectRosterConflicts(
  monthKey,
  monthGrid,
  employees,
  brands,
  processes,
  pods,
  publicHolidays = []
) {
  const daysCount = getDaysInMonth(monthKey);
  const { year, month } = parseMonthKey(monthKey);
  const monthShort = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short' });
  const holidayMap = Object.fromEntries(publicHolidays.map((h) => [h.date, h]));
  const holidayDateSet = new Set(publicHolidays.map((h) => h.date));

  const conflicts = [];
  const brandMap = Object.fromEntries(brands.map((b) => [b.id, b]));
  const processMap = Object.fromEntries(processes.map((p) => [p.id, p]));
  const podMap = Object.fromEntries(pods.map((p) => [p.id, p]));

  // 1. Employee-level availability & overlapping assignment checks
  employees.forEach((emp) => {
    const row = monthGrid[emp.id] || {};
    const pod = podMap[emp.podId];
    const primaryProcessId = pod?.processId || emp.processIds?.[0] || emp.processId;
    const primaryBrandId = pod?.brandId || emp.brandIds?.[0] || emp.brandId;
    const process = processMap[primaryProcessId];
    const brand = brandMap[primaryBrandId];
    const effectiveRule = getEffectiveOperatingRule(process, brand);

    const plannedLeaveSet = new Set(emp.plannedLeaves || []);
    const compOffSet = new Set(emp.approvedCompOffs || []);
    const weeklyOffSet = new Set(emp.weeklyOffDays || []);

    // Check assignment mismatch (Pod assigned to process/brand not linked on employee)
    if (pod && pod.processId && !(emp.processIds || []).includes(pod.processId)) {
        conflicts.push({
          id: `assign-mismatch-${emp.id}-${pod.id}`,
          severity: 'warning',
          type: 'Overlapping Assignment',
          title: `${emp.name} pod & process assignment mismatch`,
          description: `${emp.code} is placed in ${pod.name} (${processMap[pod.processId]?.name || 'process'}) without that process in their profile assignments.`,
          employeeId: emp.id,
          podId: emp.podId,
          brandId: primaryBrandId || '',
          processId: pod.processId || '',
          brandName: brand?.name || 'Unassigned',
          processName: processMap[pod.processId]?.name || 'Unassigned',
          podName: pod.name,
          day: 1,
          suggestedFixLabel: 'Inspect Profile',
          fixType: 'manual',
          fixShift: null,
        });
      }

    for (let d = 1; d <= daysCount; d++) {
      const code = row[d];
      const isWork = Boolean(SHIFT_TYPES[code]?.isWork);
      if (!isWork) continue;

      const iso = toIsoDate(monthKey, d);
      const dow = getWeekdayIndex(monthKey, d);

      // A: Directory On Leave / Inactive overlap
      if (emp.status === 'On Leave' || emp.status === 'Inactive') {
        conflicts.push({
          id: `status-leave-${emp.id}-${d}`,
          severity: 'critical',
          type: 'Unavailable Employee',
          title: `${emp.name} scheduled while ${emp.status}`,
          description: `${emp.code} is marked "${emp.status}" in the employee directory, yet assigned ${SHIFT_TYPES[code].label} (${code}) on ${monthShort} ${d}.`,
          employeeId: emp.id,
          podId: emp.podId,
          brandId: primaryBrandId || '',
          processId: primaryProcessId || '',
          brandName: brand?.name || 'Unassigned',
          processName: process?.name || 'Unassigned',
          podName: pod?.name || 'Unassigned',
          day: d,
          suggestedFixLabel: emp.status === 'On Leave' ? 'Set to Leave (LV)' : 'Set to Off (OFF)',
          fixType: 'set_shift',
          fixShift: emp.status === 'On Leave' ? 'LV' : 'OFF',
        });
        continue;
      }

      // B: Planned Leave overlap
      if (plannedLeaveSet.has(iso)) {
        conflicts.push({
          id: `planned-leave-${emp.id}-${d}`,
          severity: 'critical',
          type: 'Unavailable Employee',
          title: `${emp.name} scheduled on Planned Leave`,
          description: `${emp.code} has an approved planned leave on ${monthShort} ${d} (${iso}) and cannot work a ${SHIFT_TYPES[code].label} (${code}) shift.`,
          employeeId: emp.id,
          podId: emp.podId,
          brandId: primaryBrandId || '',
          processId: primaryProcessId || '',
          brandName: brand?.name || 'Unassigned',
          processName: process?.name || 'Unassigned',
          podName: pod?.name || 'Unassigned',
          day: d,
          suggestedFixLabel: 'Apply Leave (LV)',
          fixType: 'set_shift',
          fixShift: 'LV',
        });
        continue;
      }

      // C: Approved Comp-Off overlap
      if (compOffSet.has(iso)) {
        conflicts.push({
          id: `compoff-${emp.id}-${d}`,
          severity: 'critical',
          type: 'Unavailable Employee',
          title: `${emp.name} scheduled on Approved Comp-Off`,
          description: `${emp.code} has an approved comp-off on ${monthShort} ${d} (${iso}), overlapping with ${SHIFT_TYPES[code].label} (${code}).`,
          employeeId: emp.id,
          podId: emp.podId,
          brandId: primaryBrandId || '',
          processId: primaryProcessId || '',
          brandName: brand?.name || 'Unassigned',
          processName: process?.name || 'Unassigned',
          podName: pod?.name || 'Unassigned',
          day: d,
          suggestedFixLabel: 'Apply Comp-Off (CO)',
          fixType: 'set_shift',
          fixShift: 'CO',
        });
        continue;
      }

      // D: Brand/Process Non-Operating Day shift
      if (!isDateOperatingForRule(monthKey, d, effectiveRule, holidayDateSet)) {
        const hol = holidayMap[iso];
        const reason = hol ? `public holiday (${hol.name})` : 'non-operating Sunday/weekend';
        conflicts.push({
          id: `non-op-${emp.id}-${d}`,
          severity: 'warning',
          type: 'Non-Operating Day',
          title: `${emp.name} scheduled on closed ${brand?.code || 'brand'} day`,
          description: `${process?.name || brand?.name || 'Process'} is closed for ${reason} on ${monthShort} ${d}, yet ${emp.code} is scheduled on ${code}.`,
          employeeId: emp.id,
          podId: emp.podId,
          brandId: primaryBrandId || '',
          processId: primaryProcessId || '',
          brandName: brand?.name || 'Unassigned',
          processName: process?.name || 'Unassigned',
          podName: pod?.name || 'Unassigned',
          day: d,
          suggestedFixLabel: 'Mark Closed (HOL)',
          fixType: 'set_shift',
          fixShift: 'HOL',
        });
        continue;
      }

      // E: Employee Weekly Off Violation
      if (weeklyOffSet.has(dow)) {
        conflicts.push({
          id: `weekly-off-${emp.id}-${d}`,
          severity: 'warning',
          type: 'Unavailable Employee',
          title: `${emp.name} scheduled on Weekly Off (${getWeekdayShort(monthKey, d)})`,
          description: `${monthShort} ${d} (${getWeekdayShort(monthKey, d)}) is configured as ${emp.code}'s personal weekly off day.`,
          employeeId: emp.id,
          podId: emp.podId,
          brandId: primaryBrandId || '',
          processId: primaryProcessId || '',
          brandName: brand?.name || 'Unassigned',
          processName: process?.name || 'Unassigned',
          podName: pod?.name || 'Unassigned',
          day: d,
          suggestedFixLabel: 'Restore Weekly Off (OFF)',
          fixType: 'set_shift',
          fixShift: 'OFF',
        });
      }
    }

    // F: Unsafe Night-to-Morning turnaround (< 8h rest)
    for (let d = 1; d < daysCount; d++) {
      if (row[d] === 'N' && row[d + 1] === 'M') {
        conflicts.push({
          id: `turnaround-${emp.id}-${d + 1}`,
          severity: 'critical',
          type: 'Overlapping Assignment',
          title: `Unsafe Night → Morning turnaround for ${emp.name}`,
          description: `${emp.code} finishes a Night shift at 06:00 on ${monthShort} ${d + 1} and is immediately scheduled for Morning (06:00) the same morning.`,
          employeeId: emp.id,
          podId: emp.podId,
          brandId: primaryBrandId || '',
          processId: primaryProcessId || '',
          brandName: brand?.name || 'Unassigned',
          processName: process?.name || 'Unassigned',
          podName: pod?.name || 'Unassigned',
          day: d + 1,
          suggestedFixLabel: 'Convert to Off (OFF)',
          fixType: 'set_shift',
          fixShift: 'OFF',
        });
      }
    }

    // G: > 6 consecutive working days
    let streak = 0;
    for (let d = 1; d <= daysCount; d++) {
      if (SHIFT_TYPES[row[d]]?.isWork) {
        streak += 1;
        if (streak === 7) {
          conflicts.push({
            id: `streak-${emp.id}-${d}`,
            severity: 'warning',
            type: 'Overlapping Assignment',
            title: `${emp.name} exceeds 6 consecutive workdays`,
            description: `${emp.code} is scheduled for 7+ consecutive shifts ending on ${monthShort} ${d} without a rest day.`,
            employeeId: emp.id,
            podId: emp.podId,
            brandId: primaryBrandId || '',
            processId: primaryProcessId || '',
            brandName: brand?.name || 'Unassigned',
            processName: process?.name || 'Unassigned',
            podName: pod?.name || 'Unassigned',
            day: d,
            suggestedFixLabel: 'Insert Rest Day (OFF)',
            fixType: 'set_shift',
            fixShift: 'OFF',
          });
        }
      } else {
        streak = 0;
      }
    }

    // H: Weekly max hours exceeded
    const maxHours = Number(emp.maxWeeklyHours) || 40;
    for (let start = 1; start <= daysCount; start += 7) {
      const end = Math.min(daysCount, start + 6);
      let weekHours = 0;
      let lastWorkDay = null;
      for (let d = start; d <= end; d++) {
        const h = SHIFT_TYPES[row[d]]?.hours || 0;
        weekHours += h;
        if (h > 0) lastWorkDay = d;
      }
      if (weekHours > maxHours && lastWorkDay) {
        conflicts.push({
          id: `overtime-${emp.id}-${start}`,
          severity: 'warning',
          type: 'Overlapping Assignment',
          title: `${emp.name} exceeds ${maxHours}h weekly cap (${weekHours}h)`,
          description: `Days ${start}–${end} total ${weekHours} scheduled hours, exceeding ${emp.code}'s ${maxHours}h weekly threshold.`,
          employeeId: emp.id,
          podId: emp.podId,
          brandId: primaryBrandId || '',
          processId: primaryProcessId || '',
          brandName: brand?.name || 'Unassigned',
          processName: process?.name || 'Unassigned',
          podName: pod?.name || 'Unassigned',
          day: lastWorkDay,
          suggestedFixLabel: 'Trim Last Shift to OFF',
          fixType: 'set_shift',
          fixShift: 'OFF',
        });
      }
    }
  });

  // 2. Process-level & Pod-level daily minimum staffing & coverage gap checks (strictly on OPERATING days)
  processes.forEach((proc) => {
    if (proc.status !== 'Active') return;
    const brand = brandMap[proc.brandId];
    const effectiveRule = getEffectiveOperatingRule(proc, brand);
    const minRequired = Math.max(1, Number(proc.minStaffPerDay || 1));
    const procStaff = getEmployeesForProcess(proc.id, employees, pods);
    const procPod = pods.find((p) => p.processId === proc.id);

    for (let d = 1; d <= daysCount; d++) {
      if (!isDateOperatingForRule(monthKey, d, effectiveRule, holidayDateSet)) {
        continue;
      }

      const iso = toIsoDate(monthKey, d);
      let workingCount = 0;
      let leaveCount = 0;
      let compOffCount = 0;
      let weeklyOffCount = 0;
      const availableCover = [];

      procStaff.forEach((member) => {
        const code = monthGrid[member.id]?.[d];
        if (SHIFT_TYPES[code]?.isWork) {
          workingCount += 1;
        } else if (code === 'LV' || member.status === 'On Leave' || (member.plannedLeaves || []).includes(iso)) {
          leaveCount += 1;
        } else if (code === 'CO' || (member.approvedCompOffs || []).includes(iso)) {
          compOffCount += 1;
        } else if (code === 'OFF' && member.status === 'Active') {
          weeklyOffCount += 1;
          const candidateShift = member.preferredShift || procPod?.defaultShift || 'M';
          const prevDayShift = d > 1 ? monthGrid[member.id]?.[d - 1] : null;
          const nextDayShift = d < daysCount ? monthGrid[member.id]?.[d + 1] : null;
          const badTurnaround =
            (prevDayShift === 'N' && candidateShift === 'M') ||
            (candidateShift === 'N' && nextDayShift === 'M');
          if (!badTurnaround) {
            availableCover.push(member);
          }
        }
      });

      if (workingCount < minRequired) {
        const candidate = availableCover[0];
        const reasonParts = [];
        if (procStaff.length < minRequired) {
          reasonParts.push(`only ${procStaff.length} staff assigned total`);
        }
        if (leaveCount > 0) reasonParts.push(`${leaveCount} on planned leave`);
        if (compOffCount > 0) reasonParts.push(`${compOffCount} on comp-off`);
        if (weeklyOffCount > 0) reasonParts.push(`${weeklyOffCount} on weekly off`);

        conflicts.push({
          id: `coverage-${proc.id}-${d}`,
          severity: workingCount === 0 ? 'critical' : 'warning',
          type: workingCount === 0 ? 'Coverage Gap' : 'Insufficient Staffing',
          title: `${proc.name}: ${workingCount}/${minRequired} staff on ${monthShort} ${d}`,
          description: `${brand?.name || 'Brand'} requires minimum ${minRequired} staff on operating days (${reasonParts.join(', ') || 'under-scheduled'}).`,
          employeeId: candidate?.id || null,
          podId: candidate?.podId || procPod?.id || '',
          brandId: brand?.id || '',
          processId: proc.id,
          brandName: brand?.name || 'Unassigned',
          processName: proc.name,
          podName: procPod?.name || proc.name,
          day: d,
          suggestedFixLabel: candidate
            ? `Assign ${candidate.name.split(' ')[0]} (${candidate.preferredShift || procPod?.defaultShift || 'M'})`
            : 'No Available Replacement',
          fixType: candidate ? 'assign_pod_cover' : 'manual',
          fixShift: candidate?.preferredShift || procPod?.defaultShift || 'M',
        });
      }
    }
  });

  return conflicts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return a.day - b.day;
  });
}

export function applyConflictResolution(conflict, monthGrid) {
  if (!conflict || !conflict.employeeId || !conflict.day) return monthGrid;
  const empRow = monthGrid[conflict.employeeId];
  if (!empRow) return monthGrid;

  return {
    ...monthGrid,
    [conflict.employeeId]: {
      ...empRow,
      [conflict.day]: conflict.fixShift || 'OFF',
    },
  };
}

export function getEmployeeMonthStats(empRow, daysCount) {
  let shifts = 0;
  let hours = 0;
  let offDays = 0;
  let leaveDays = 0;
  let compOffDays = 0;
  let holidayDays = 0;

  for (let d = 1; d <= daysCount; d++) {
    const code = empRow?.[d] || 'OFF';
    const meta = SHIFT_TYPES[code];
    if (meta?.isWork) {
      shifts += 1;
      hours += meta.hours;
    } else if (code === 'LV') {
      leaveDays += 1;
    } else if (code === 'CO') {
      compOffDays += 1;
    } else if (code === 'HOL') {
      holidayDays += 1;
    } else {
      offDays += 1;
    }
  }

  return { shifts, hours, offDays, leaveDays, compOffDays, holidayDays };
}

export function exportRosterToCsv(monthKey, monthGrid, employees, brands, processes, pods) {
  const daysCount = getDaysInMonth(monthKey);
  const brandMap = Object.fromEntries(brands.map((b) => [b.id, b.name]));
  const processMap = Object.fromEntries(processes.map((p) => [p.id, p.name]));
  const podMap = Object.fromEntries(pods.map((p) => [p.id, p.name]));

  const headers = [
    'Employee ID',
    'Name',
    'Role',
    'Brands',
    'Processes',
    'Pod',
    ...Array.from({ length: daysCount }, (_, i) => `${monthKey}-${String(i + 1).padStart(2, '0')}`),
    'Total Shifts',
    'Total Hours',
  ];

  const rows = employees.map((emp) => {
    const empRow = monthGrid[emp.id] || {};
    const stats = getEmployeeMonthStats(empRow, daysCount);
    const dayValues = Array.from({ length: daysCount }, (_, i) => empRow[i + 1] || 'OFF');
    const brandNames = (emp.brandIds || []).map((id) => brandMap[id]).filter(Boolean).join('; ');
    const processNames = (emp.processIds || []).map((id) => processMap[id]).filter(Boolean).join('; ');
    return [
      emp.code,
      emp.name,
      emp.role,
      brandNames,
      processNames,
      podMap[emp.podId] || '',
      ...dayValues,
      stats.shifts,
      stats.hours,
    ];
  });

  const csvContent = [headers, ...rows]
    .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `smartroster-${monthKey}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
