import {
  DEFAULT_MONTH_KEY,
  INITIAL_BRANDS,
  INITIAL_EMPLOYEES,
  INITIAL_PODS,
  INITIAL_PROCESSES,
  INITIAL_PUBLIC_HOLIDAYS,
  INITIAL_ROSTER_BY_MONTH,
} from '../data/seedData.js';

const STORAGE_KEY = 'smartroster_workspace_v3';

function normalizeEmployee(emp) {
  const brandIds = Array.isArray(emp.brandIds)
    ? emp.brandIds
    : emp.brandId
      ? [emp.brandId]
      : [];
  const processIds = Array.isArray(emp.processIds)
    ? emp.processIds
    : emp.processId
      ? [emp.processId]
      : [];
  const weeklyOffDays = Array.isArray(emp.weeklyOffDays) ? emp.weeklyOffDays : [0, 6];
  const plannedLeaves = Array.isArray(emp.plannedLeaves) ? emp.plannedLeaves : [];
  const approvedCompOffs = Array.isArray(emp.approvedCompOffs) ? emp.approvedCompOffs : [];

  return {
    ...emp,
    brandIds,
    processIds,
    podId: emp.podId || '',
    weeklyOffDays,
    plannedLeaves,
    approvedCompOffs,
  };
}

function normalizeBrand(brand) {
  return {
    ...brand,
    operatingRule: brand.operatingRule || '365_days',
  };
}

function normalizeProcess(proc) {
  return {
    ...proc,
    operatingRule: proc.operatingRule || 'inherit',
  };
}

export function getInitialState() {
  return {
    brands: INITIAL_BRANDS.map(normalizeBrand),
    processes: INITIAL_PROCESSES.map(normalizeProcess),
    pods: INITIAL_PODS,
    employees: INITIAL_EMPLOYEES.map(normalizeEmployee),
    publicHolidays: INITIAL_PUBLIC_HOLIDAYS,
    rosterByMonth: INITIAL_ROSTER_BY_MONTH,
    activeMonth: DEFAULT_MONTH_KEY,
    theme: 'light',
  };
}

export function loadWorkspaceState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.employees) || !Array.isArray(parsed.brands)) {
      return getInitialState();
    }
    return {
      ...getInitialState(),
      ...parsed,
      brands: parsed.brands.map(normalizeBrand),
      processes: Array.isArray(parsed.processes)
        ? parsed.processes.map(normalizeProcess)
        : INITIAL_PROCESSES.map(normalizeProcess),
      pods: Array.isArray(parsed.pods) ? parsed.pods : INITIAL_PODS,
      employees: parsed.employees.map(normalizeEmployee),
      publicHolidays: Array.isArray(parsed.publicHolidays)
        ? parsed.publicHolidays
        : INITIAL_PUBLIC_HOLIDAYS,
      rosterByMonth:
        parsed.rosterByMonth && typeof parsed.rosterByMonth === 'object'
          ? parsed.rosterByMonth
          : INITIAL_ROSTER_BY_MONTH,
    };
  } catch {
    return getInitialState();
  }
}

export function saveWorkspaceState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function clearWorkspaceState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return getInitialState();
}
