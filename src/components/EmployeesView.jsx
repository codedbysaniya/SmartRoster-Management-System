import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarOff,
  CalendarRange,
  CheckCircle2,
  Clock,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserX,
} from 'lucide-react';
import Modal from './Modal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { SHIFT_TYPES, WEEKDAYS } from '../data/seedData.js';
import { formatMonthLabel } from '../utils/rosterEngine.js';

const EMPTY_FORM = {
  code: '',
  name: '',
  email: '',
  role: '',
  brandIds: [],
  processIds: [],
  podId: '',
  preferredShift: 'M',
  maxWeeklyHours: 40,
  weeklyOffDays: [0, 6],
  plannedLeaves: [],
  approvedCompOffs: [],
  status: 'Active',
};

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function EmployeesView({
  activeMonth,
  employees,
  brands,
  processes,
  pods,
  availabilityImpact,
  onDismissAvailabilityImpact,
  onInspectProcessGaps,
  onRebalanceRoster,
  onSaveEmployee,
  onDeleteEmployee,
  onOpenAvailability,
  onOpenEmployeeRoster,
  onOpenPodRoster,
  externalCreateTrigger,
  onClearExternalCreate,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [brandFilter, setBrandFilter] = useState('All');
  const [processFilter, setProcessFilter] = useState('All');
  const [podFilter, setPodFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [viewTarget, setViewTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const brandMap = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b])), [brands]);
  const processMap = useMemo(() => Object.fromEntries(processes.map((p) => [p.id, p])), [processes]);
  const podMap = useMemo(() => Object.fromEntries(pods.map((p) => [p.id, p])), [pods]);

  const openCreateModal = () => {
    const maxNumeric = employees.reduce((acc, e) => {
      const m = String(e.code || '').match(/(\d+)$/);
      return m ? Math.max(acc, Number(m[1])) : acc;
    }, 100);
    const defaultBrand = brands[0]?.id ? [brands[0].id] : [];
    const defaultProcess = processes.find((p) => p.brandId === brands[0]?.id)?.id
      ? [processes.find((p) => p.brandId === brands[0]?.id).id]
      : [];
    const defaultPod = pods.find((p) => p.brandId === brands[0]?.id)?.id || '';

    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      code: `EMP-${maxNumeric + 1}`,
      brandIds: defaultBrand,
      processIds: defaultProcess,
      podId: defaultPod,
    });
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (externalCreateTrigger) {
      openCreateModal();
      onClearExternalCreate();
    }
  }, [externalCreateTrigger]);

  const openEditModal = (emp) => {
    setEditingId(emp.id);
    setForm({
      code: emp.code,
      name: emp.name,
      email: emp.email,
      role: emp.role,
      brandIds: [...(emp.brandIds || [])],
      processIds: [...(emp.processIds || [])],
      podId: emp.podId || '',
      preferredShift: emp.preferredShift || 'M',
      maxWeeklyHours: emp.maxWeeklyHours || 40,
      weeklyOffDays: [...(emp.weeklyOffDays || [0, 6])],
      plannedLeaves: [...(emp.plannedLeaves || [])],
      approvedCompOffs: [...(emp.approvedCompOffs || [])],
      status: emp.status || 'Active',
    });
    setFormError('');
    setModalOpen(true);
  };

  const toggleBrand = (brandId) => {
    setForm((prev) => {
      const exists = prev.brandIds.includes(brandId);
      const nextBrandIds = exists
        ? prev.brandIds.filter((id) => id !== brandId)
        : [...prev.brandIds, brandId];

      const nextProcessIds = exists
        ? prev.processIds.filter((pid) => processMap[pid]?.brandId !== brandId)
        : prev.processIds;

      return {
        ...prev,
        brandIds: nextBrandIds,
        processIds: nextProcessIds,
      };
    });
  };

  const toggleProcess = (proc) => {
    setForm((prev) => {
      const exists = prev.processIds.includes(proc.id);
      const nextProcessIds = exists
        ? prev.processIds.filter((id) => id !== proc.id)
        : [...prev.processIds, proc.id];
      const nextBrandIds =
        !exists && proc.brandId && !prev.brandIds.includes(proc.brandId)
          ? [...prev.brandIds, proc.brandId]
          : prev.brandIds;
      return {
        ...prev,
        brandIds: nextBrandIds,
        processIds: nextProcessIds,
      };
    });
  };

  const toggleFormWeekday = (dayIdx) => {
    setForm((prev) => {
      const exists = prev.weeklyOffDays.includes(dayIdx);
      const next = exists
        ? prev.weeklyOffDays.filter((d) => d !== dayIdx)
        : [...prev.weeklyOffDays, dayIdx].sort((a, b) => a - b);
      return { ...prev, weeklyOffDays: next };
    });
  };

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (statusFilter === 'Multi-Brand') {
        if ((emp.brandIds || []).length < 2) return false;
      } else if (statusFilter !== 'All' && emp.status !== statusFilter) {
        return false;
      }
      if (brandFilter !== 'All' && !(emp.brandIds || []).includes(brandFilter)) return false;
      if (processFilter !== 'All' && !(emp.processIds || []).includes(processFilter)) return false;
      if (podFilter !== 'All' && emp.podId !== podFilter) return false;
      if (!q) return true;

      const brandNames = (emp.brandIds || [])
        .map((id) => brandMap[id]?.name.toLowerCase() || '')
        .join(' ');
      const processNames = (emp.processIds || [])
        .map((id) => processMap[id]?.name.toLowerCase() || '')
        .join(' ');

      return (
        emp.name.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q) ||
        brandNames.includes(q) ||
        processNames.includes(q)
      );
    });
  }, [employees, search, statusFilter, brandFilter, processFilter, podFilter, brandMap, processMap]);

  const summary = useMemo(() => {
    const active = employees.filter((e) => e.status === 'Active').length;
    const onLeave = employees.filter((e) => e.status === 'On Leave').length;
    const multiBrand = employees.filter((e) => (e.brandIds || []).length > 1).length;
    return { total: employees.length, active, onLeave, multiBrand };
  }, [employees]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedCode = form.code.trim().toUpperCase();
    if (!form.name.trim() || !trimmedCode || !form.email.trim()) {
      setFormError('Employee ID, full name, and email are required.');
      return;
    }
    if (employees.some((emp) => emp.id !== editingId && emp.code.toUpperCase() === trimmedCode)) {
      setFormError(`Employee ID "${trimmedCode}" already exists.`);
      return;
    }
    if (form.brandIds.length === 0) {
      setFormError('Assign at least one brand to this employee.');
      return;
    }

    onSaveEmployee({
      id: editingId || `emp-${Date.now()}`,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      email: form.email.trim(),
      role: form.role.trim() || 'Operations Specialist',
      brandIds: form.brandIds,
      processIds: form.processIds,
      podId: form.podId || '',
      preferredShift: form.preferredShift,
      maxWeeklyHours: Math.max(8, Math.min(60, Number(form.maxWeeklyHours) || 40)),
      weeklyOffDays: form.weeklyOffDays,
      plannedLeaves: form.plannedLeaves,
      approvedCompOffs: form.approvedCompOffs,
      status: form.status,
    });
    setModalOpen(false);
  };

  const statusLabel = (status) => {
    if (status === 'Active') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Active
        </span>
      );
    }
    if (status === 'On Leave') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          <Clock className="h-3.5 w-3.5" />
          On Leave
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <UserX className="h-3.5 w-3.5" />
        Inactive
      </span>
    );
  };

  const viewedEmployee = viewTarget ? employees.find((e) => e.id === viewTarget.id) || viewTarget : null;

  return (
    <div className="space-y-5">
      {availabilityImpact ? (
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
                    Roster synced for {formatMonthLabel(activeMonth)}. No coverage gaps were introduced.
                  </p>
                ) : (
                  <div className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                    <p className="tabular-nums">
                      Identified{' '}
                      <strong>
                        {availabilityImpact.newlyAffectedGapDays.length} new coverage gap
                        {availabilityImpact.newlyAffectedGapDays.length === 1 ? '' : 's'}
                      </strong>{' '}
                      ({availabilityImpact.totalAffectedGapDays.length} total shortfall day
                      {availabilityImpact.totalAffectedGapDays.length === 1 ? '' : 's'} on assigned processes).
                    </p>
                    {availabilityImpact.gapDetails.slice(0, 4).map((g, idx) => (
                      <p key={`${g.processId}-${g.day}-${idx}`} className="font-mono text-[11px] tabular-nums">
                        {g.dateLabel} · {g.brandCode} {g.processName}: {g.workingCount}/{g.minRequired} staff ({g.reason})
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {availabilityImpact.gapDetails.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => onInspectProcessGaps(availabilityImpact.gapDetails[0].processId)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Inspect Process Gaps
                  </button>
                  <button
                    type="button"
                    onClick={onRebalanceRoster}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                  >
                    Auto-Rebalance Month
                  </button>
                </>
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

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
        <span>
          Showing <strong className="font-semibold text-slate-900 dark:text-slate-100">{filteredEmployees.length}</strong> of{' '}
          {summary.total} employees · {summary.active} active · {summary.multiBrand} cross-trained multi-brand ·{' '}
          {summary.onLeave} on leave
        </span>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID, brand, process..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              aria-label="Filter by brand"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="All">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={processFilter}
              onChange={(e) => setProcessFilter(e.target.value)}
              aria-label="Filter by process"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="All">All Processes</option>
              {processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={podFilter}
              onChange={(e) => setPodFilter(e.target.value)}
              aria-label="Filter by pod"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="All">All Pods</option>
              {pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1 self-start rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {['All', 'Active', 'Multi-Brand', 'On Leave', 'Inactive'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filteredEmployees.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No employees match the current filters
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try clearing your filters or add a new team member.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('All');
                  setBrandFilter('All');
                  setProcessFilter('All');
                  setPodFilter('All');
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Add Employee
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Assigned Brands & Processes</th>
                  <th className="px-5 py-3">Pod</th>
                  <th className="px-5 py-3">Weekly Offs & Leaves</th>
                  <th className="px-5 py-3">Shift</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEmployees.map((emp) => {
                  const empBrands = (emp.brandIds || []).map((id) => brandMap[id]).filter(Boolean);
                  const empProcesses = (emp.processIds || []).map((id) => processMap[id]).filter(Boolean);
                  const pod = podMap[emp.podId];
                  const isLead = pod?.leadEmployeeId === emp.id;
                  const offLabels = (emp.weeklyOffDays || []).map((d) => WEEKDAY_SHORT[d]).join(', ');
                  const leaveCount = (emp.plannedLeaves || []).length;
                  const compCount = (emp.approvedCompOffs || []).length;

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                        {emp.code}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setViewTarget(emp)}
                          className="text-left font-medium text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {emp.name}
                        </button>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {emp.role}
                          {isLead ? ' · Pod Lead' : ''}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-700 dark:text-slate-200">
                        <p className="font-medium">
                          {empBrands.length > 0 ? empBrands.map((b) => b.name).join(' · ') : 'Unassigned'}
                          {empBrands.length > 1 ? (
                            <span className="ml-1.5 text-blue-600 dark:text-blue-400">
                              ({empBrands.length} brands)
                            </span>
                          ) : null}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {empProcesses.length > 0
                            ? empProcesses.map((p) => p.name).join(' · ')
                            : 'No processes'}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-700 whitespace-nowrap dark:text-slate-200">
                        {pod?.name || 'Unassigned'}
                      </td>
                      <td className="px-5 py-3 text-xs whitespace-nowrap">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          Off: {offLabels || 'None'}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {leaveCount} leave{leaveCount === 1 ? '' : 's'} · {compCount} comp-off
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {emp.preferredShift}
                        </span>{' '}
                        · {emp.maxWeeklyHours}h
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">{statusLabel(emp.status)}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenAvailability(emp)}
                            aria-label={`Availability for ${emp.name}`}
                            title="Weekly offs, planned leaves & comp-offs"
                            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            <CalendarOff className="h-3.5 w-3.5" />
                            Availability
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewTarget(emp)}
                            aria-label={`View ${emp.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            aria-label={`Edit ${emp.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(emp)}
                            aria-label={`Delete ${emp.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Employee Profile Modal */}
      <Modal
        isOpen={Boolean(viewedEmployee)}
        onClose={() => setViewTarget(null)}
        title={viewedEmployee ? viewedEmployee.name : ''}
        subtitle={viewedEmployee ? `${viewedEmployee.code} · ${viewedEmployee.role} · ${viewedEmployee.email}` : ''}
        maxWidth="max-w-lg"
      >
        {viewedEmployee ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Status</p>
                <div className="mt-1">{statusLabel(viewedEmployee.status)}</div>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Preferred Shift</p>
                <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  <span className="font-mono">{viewedEmployee.preferredShift}</span> ·{' '}
                  {SHIFT_TYPES[viewedEmployee.preferredShift]?.label}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Weekly Cap</p>
                <p className="mt-1 font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {viewedEmployee.maxWeeklyHours}h / week
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-b border-slate-100 pb-4 text-xs dark:border-slate-800">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Weekly Offs</p>
                <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {(viewedEmployee.weeklyOffDays || []).map((d) => WEEKDAY_SHORT[d]).join(', ') || 'None'}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Planned Leaves</p>
                <p className="mt-1 font-mono text-slate-900 tabular-nums dark:text-slate-100">
                  {(viewedEmployee.plannedLeaves || []).length} day(s)
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Approved Comp-Offs</p>
                <p className="mt-1 font-mono text-slate-900 tabular-nums dark:text-slate-100">
                  {(viewedEmployee.approvedCompOffs || []).length} day(s)
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Assigned Brands ({(viewedEmployee.brandIds || []).length})
              </p>
              <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {(viewedEmployee.brandIds || []).map((bid) => {
                  const b = brandMap[bid];
                  if (!b) return null;
                  return (
                    <li key={bid} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                        <span
                          className="h-2 w-2 rounded-xs"
                          style={{ backgroundColor: b.accentHex }}
                          aria-hidden="true"
                        />
                        {b.name}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {b.code} · {b.slaTier}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Assigned Processes ({(viewedEmployee.processIds || []).length})
              </p>
              {(viewedEmployee.processIds || []).length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-400">No processes assigned.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {(viewedEmployee.processIds || []).map((pid) => {
                    const proc = processMap[pid];
                    if (!proc) return null;
                    const b = brandMap[proc.brandId];
                    return (
                      <li key={pid} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{proc.name}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {b?.code || '—'} · {proc.shiftPattern}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Operational Pod</p>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {podMap[viewedEmployee.podId]?.name || 'Unassigned'}
                {podMap[viewedEmployee.podId]?.leadEmployeeId === viewedEmployee.id
                  ? ' (Pod Lead)'
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const empId = viewedEmployee.id;
                    setViewTarget(null);
                    onOpenEmployeeRoster(empId);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  <CalendarRange className="h-3.5 w-3.5" />
                  View Employee Schedule
                </button>
                {viewedEmployee.podId ? (
                  <button
                    type="button"
                    onClick={() => {
                      const podId = viewedEmployee.podId;
                      setViewTarget(null);
                      onOpenPodRoster(podId);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                  >
                    Open Pod Roster
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewedEmployee;
                    setViewTarget(null);
                    onOpenAvailability(target);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Manage Availability
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewedEmployee;
                    setViewTarget(null);
                    openEditModal(target);
                  }}
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Edit Employee
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add / Edit Employee Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Employee' : 'Add Employee'}
        subtitle="Assign brands, processes, pod, shift preferences, and weekly off days."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {formError}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Employee ID
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="EMP-133"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Jordan Alvarez"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Work Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="j.alvarez@smartroster.io"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Role / Title
              </label>
              <input
                type="text"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="Senior Specialist"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                Assigned Brands ({form.brandIds.length} selected)
              </p>
              <div className="max-h-36 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                {brands.map((brand) => {
                  const checked = form.brandIds.includes(brand.id);
                  return (
                    <label
                      key={brand.id}
                      className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBrand(brand.id)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {brand.name}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{brand.code}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                Assigned Processes ({form.processIds.length} selected)
              </p>
              <div className="max-h-36 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                {processes.map((proc) => {
                  const checked = form.processIds.includes(proc.id);
                  const b = brandMap[proc.brandId];
                  return (
                    <label
                      key={proc.id}
                      className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProcess(proc)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {proc.name}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{b?.code || '—'}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              Employee Weekly Off Days
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((wd) => {
                const active = form.weeklyOffDays.includes(wd.day);
                return (
                  <button
                    key={wd.day}
                    type="button"
                    onClick={() => toggleFormWeekday(wd.day)}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    {wd.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Primary Pod
              </label>
              <select
                value={form.podId}
                onChange={(e) => setForm({ ...form, podId: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Preferred Shift
              </label>
              <select
                value={form.preferredShift}
                onChange={(e) => setForm({ ...form, preferredShift: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="M">M — Morning</option>
                <option value="A">A — Afternoon</option>
                <option value="N">N — Night</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="w-full sm:w-44">
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Max Weekly Hours
            </label>
            <input
              type="number"
              min="8"
              max="60"
              value={form.maxWeeklyHours}
              onChange={(e) => setForm({ ...form, maxWeeklyHours: e.target.value })}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {editingId ? 'Save Changes' : 'Add Employee'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteEmployee(deleteTarget.id);
        }}
        title="Remove Employee"
        message={
          deleteTarget
            ? `Remove ${deleteTarget.name} (${deleteTarget.code}) from the directory and clear their scheduled roster entries?`
            : ''
        }
        confirmLabel="Remove Employee"
      />
    </div>
  );
}
