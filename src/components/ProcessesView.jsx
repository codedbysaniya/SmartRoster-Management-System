import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CalendarRange, CheckCircle2, PauseCircle, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import Modal from './Modal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { OPERATING_RULES } from '../data/seedData.js';
import { getEffectiveOperatingRule } from '../utils/rosterEngine.js';

const EMPTY_PROCESS = {
  name: '',
  brandId: '',
  operatingRule: 'inherit',
  shiftPattern: '24/7 Rotational',
  minStaffPerDay: 2,
  slaTarget: '< 10 min response',
  status: 'Active',
};

export default function ProcessesView({
  processes,
  brands,
  pods,
  employees,
  publicHolidays,
  onSaveProcess,
  onDeleteProcess,
  onAssignProcessEmployees,
  onOpenProcessRoster,
  onOpenHolidays,
  externalCreateTrigger,
  onClearExternalCreate,
}) {
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PROCESS);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [staffProcess, setStaffProcess] = useState(null);
  const [selectedEmpIds, setSelectedEmpIds] = useState([]);
  const [staffSearch, setStaffSearch] = useState('');

  const brandMap = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b])), [brands]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_PROCESS, brandId: brands[0]?.id || '' });
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (externalCreateTrigger) {
      openCreateModal();
      onClearExternalCreate();
    }
  }, [externalCreateTrigger]);

  const openEditModal = (proc) => {
    setEditingId(proc.id);
    setForm({
      ...proc,
      operatingRule: proc.operatingRule || 'inherit',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openStaffModal = (proc) => {
    const currentIds = employees
      .filter((e) => (e.processIds || []).includes(proc.id))
      .map((e) => e.id);
    setStaffProcess(proc);
    setSelectedEmpIds(currentIds);
    setStaffSearch('');
  };

  const toggleStaffMember = (empId) => {
    setSelectedEmpIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const handleSaveStaff = (e) => {
    e.preventDefault();
    if (staffProcess) {
      onAssignProcessEmployees(staffProcess.id, staffProcess.brandId, selectedEmpIds);
      setStaffProcess(null);
    }
  };

  const filteredProcesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return processes.filter((p) => {
      if (brandFilter !== 'All' && p.brandId !== brandFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.shiftPattern.toLowerCase().includes(q) ||
        p.slaTarget.toLowerCase().includes(q)
      );
    });
  }, [processes, search, brandFilter]);

  const filteredModalEmployees = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.code.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q)
    );
  }, [employees, staffSearch]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Process name is required.');
      return;
    }
    onSaveProcess({
      id: editingId || `prc-${Date.now()}`,
      ...form,
      name: form.name.trim(),
      operatingRule: form.operatingRule || 'inherit',
      minStaffPerDay: Math.max(1, Math.min(25, Number(form.minStaffPerDay) || 1)),
      slaTarget: form.slaTarget.trim() || '99.0% SLA',
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search processes or SLA..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
            />
          </div>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Filter by brand"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="All">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenHolidays}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Public Holidays ({publicHolidays.length})
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Process
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filteredProcesses.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No processes found</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Define an operational workflow with working rules and minimum daily coverage.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {(search || brandFilter !== 'All') ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setBrandFilter('All');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Clear Filters
                </button>
              ) : null}
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Add Process
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Process Name</th>
                  <th className="px-5 py-3">Brand</th>
                  <th className="px-5 py-3">Working Rule</th>
                  <th className="px-5 py-3 text-right">Min Coverage</th>
                  <th className="px-5 py-3">SLA Target</th>
                  <th className="px-5 py-3 text-right">Pods</th>
                  <th className="px-5 py-3 text-right">Staff</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProcesses.map((proc) => {
                  const brand = brandMap[proc.brandId];
                  const podCount = pods.filter((p) => p.processId === proc.id).length;
                  const staffCount = employees.filter((e) =>
                    (e.processIds || []).includes(proc.id)
                  ).length;
                  const effectiveRuleId = getEffectiveOperatingRule(proc, brand);
                  const effectiveMeta = OPERATING_RULES[effectiveRuleId];
                  const isOverride = proc.operatingRule && proc.operatingRule !== 'inherit';

                  return (
                    <tr key={proc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{proc.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{proc.shiftPattern}</p>
                      </td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap dark:text-slate-300">
                        {brand ? `${brand.code} · ${brand.name}` : 'Unassigned'}
                      </td>
                      <td className="px-5 py-3 text-xs whitespace-nowrap">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {effectiveMeta?.shortLabel || effectiveRuleId}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isOverride ? 'Process override' : 'Inherited from brand'}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {proc.minStaffPerDay} / day
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {proc.slaTarget}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                        {podCount}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {staffCount}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        {proc.status === 'Active' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                            <PauseCircle className="h-3.5 w-3.5" />
                            Paused
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenProcessRoster(proc.id)}
                            aria-label={`View roster for ${proc.name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                          >
                            <CalendarRange className="h-3.5 w-3.5" />
                            Roster
                          </button>
                          <button
                            type="button"
                            onClick={() => openStaffModal(proc)}
                            aria-label={`Assign staff to ${proc.name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            <Users className="h-3.5 w-3.5" />
                            Staff
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(proc)}
                            aria-label={`Edit ${proc.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(proc)}
                            aria-label={`Delete ${proc.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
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

      {/* Add / Edit Process Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Process' : 'Add Process'}
        subtitle="Processes can inherit or override their parent brand's operating calendar rule."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {formError}
            </p>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Process Name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Fraud Verification"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Brand
              </label>
              <select
                value={form.brandId}
                onChange={(e) => setForm({ ...form, brandId: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Shift Pattern
              </label>
              <select
                value={form.shiftPattern}
                onChange={(e) => setForm({ ...form, shiftPattern: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="24/7 Rotational">24/7 Rotational</option>
                <option value="Extended 16x7">Extended 16x7</option>
                <option value="Morning & Afternoon">Morning & Afternoon</option>
                <option value="Morning">Morning</option>
                <option value="Business Hours">Business Hours</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Process Operating Rule
            </label>
            <select
              value={form.operatingRule}
              onChange={(e) => setForm({ ...form, operatingRule: e.target.value })}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="inherit">
                Inherit from Brand (
                {OPERATING_RULES[brandMap[form.brandId]?.operatingRule || '365_days']?.shortLabel})
              </option>
              <option value="365_days">Override: 365 Days Operating</option>
              <option value="except_holidays">Override: Every Day Except Public Holidays</option>
              <option value="sundays_and_holidays_off">Override: Sundays & Public Holidays Off</option>
              <option value="weekdays_only">Override: Weekdays Only (Mon–Fri)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Min Employee Coverage
              </label>
              <input
                type="number"
                min="1"
                max="25"
                value={form.minStaffPerDay}
                onChange={(e) => setForm({ ...form, minStaffPerDay: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                SLA Target
              </label>
              <input
                type="text"
                value={form.slaTarget}
                onChange={(e) => setForm({ ...form, slaTarget: e.target.value })}
                placeholder="< 90 sec triage"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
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
                <option value="Paused">Paused</option>
              </select>
            </div>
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
              {editingId ? 'Save Changes' : 'Add Process'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Process Staff Assignment Modal */}
      <Modal
        isOpen={Boolean(staffProcess)}
        onClose={() => setStaffProcess(null)}
        title={staffProcess ? `Assign Staff — ${staffProcess.name}` : ''}
        subtitle={
          staffProcess
            ? `Selected employees will also be linked to ${brandMap[staffProcess.brandId]?.name || 'this brand'}.`
            : ''
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveStaff} className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder="Search employees..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {selectedEmpIds.length} assigned
            </span>
          </div>

          <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
            {filteredModalEmployees.map((emp) => {
              const checked = selectedEmpIds.includes(emp.id);
              return (
                <label
                  key={emp.id}
                  className="flex cursor-pointer items-center justify-between px-3 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStaffMember(emp.id)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">{emp.name}</span>
                      <span className="ml-1.5 font-mono text-slate-400">{emp.code}</span>
                    </span>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">{emp.role}</span>
                </label>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStaffProcess(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save Process Staffing
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteProcess(deleteTarget.id);
        }}
        title="Delete Process"
        message={deleteTarget ? `Remove "${deleteTarget.name}" from active processes?` : ''}
        confirmLabel="Delete Process"
      />
    </div>
  );
}
