import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CalendarRange, CheckCircle2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import Modal from './Modal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { OPERATING_RULES } from '../data/seedData.js';

const EMPTY_BRAND = {
  code: '',
  name: '',
  industry: '',
  accountLead: '',
  slaTier: '24/7 Operations',
  operatingRule: '365_days',
  targetCoverage: 95,
  accentHex: '#2563EB',
  status: 'Active',
};

export default function BrandsView({
  brands,
  processes,
  pods,
  employees,
  publicHolidays,
  onSaveBrand,
  onDeleteBrand,
  onAssignBrandEmployees,
  onOpenBrandRoster,
  onOpenHolidays,
  externalCreateTrigger,
  onClearExternalCreate,
}) {
  const [search, setSearch] = useState('');
  const [ruleFilter, setRuleFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_BRAND);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [staffBrand, setStaffBrand] = useState(null);
  const [selectedEmpIds, setSelectedEmpIds] = useState([]);
  const [staffSearch, setStaffSearch] = useState('');

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_BRAND);
    setFormError('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (externalCreateTrigger) {
      openCreateModal();
      onClearExternalCreate();
    }
  }, [externalCreateTrigger]);

  const openEditModal = (brand) => {
    setEditingId(brand.id);
    setForm({
      ...brand,
      operatingRule: brand.operatingRule || '365_days',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openStaffModal = (brand) => {
    const currentIds = employees
      .filter((e) => (e.brandIds || []).includes(brand.id))
      .map((e) => e.id);
    setStaffBrand(brand);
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
    if (staffBrand) {
      onAssignBrandEmployees(staffBrand.id, selectedEmpIds);
      setStaffBrand(null);
    }
  };

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    return brands.filter((b) => {
      if (ruleFilter !== 'All' && (b.operatingRule || '365_days') !== ruleFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.industry.toLowerCase().includes(q) ||
        b.accountLead.toLowerCase().includes(q)
      );
    });
  }, [brands, search, ruleFilter]);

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
    const cleanCode = form.code.trim().toUpperCase().slice(0, 6);
    if (!form.name.trim() || !cleanCode) {
      setFormError('Brand name and short code are required.');
      return;
    }
    if (brands.some((b) => b.id !== editingId && b.code.toUpperCase() === cleanCode)) {
      setFormError(`Brand code "${cleanCode}" is already in use.`);
      return;
    }
    onSaveBrand({
      id: editingId || `brd-${Date.now()}`,
      ...form,
      code: cleanCode,
      name: form.name.trim(),
      industry: form.industry.trim() || 'Operations',
      accountLead: form.accountLead.trim() || 'Unassigned',
      operatingRule: form.operatingRule || '365_days',
      targetCoverage: Math.max(50, Math.min(100, Number(form.targetCoverage) || 95)),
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
              placeholder="Search brands, codes, leads..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
            />
          </div>

          <select
            value={ruleFilter}
            onChange={(e) => setRuleFilter(e.target.value)}
            aria-label="Filter by operating rule"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="All">All Operating Rules</option>
            <option value="365_days">365 Days Operating</option>
            <option value="except_holidays">Every Day Except Public Holidays</option>
            <option value="sundays_and_holidays_off">Sundays & Public Holidays Off</option>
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
            Add Brand
          </button>
        </div>
      </div>

      {filteredBrands.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No brands found</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create a client or internal brand to configure operating days and team coverage.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {(search || ruleFilter !== 'All') ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setRuleFilter('All');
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
              Add Brand
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredBrands.map((brand) => {
            const brandProcs = processes.filter((p) => p.brandId === brand.id);
            const podCount = pods.filter((p) => p.brandId === brand.id).length;
            const assignedStaff = employees.filter((e) => (e.brandIds || []).includes(brand.id));
            const staffCount = assignedStaff.length;
            const ruleMeta = OPERATING_RULES[brand.operatingRule || '365_days'];
            const overrideCount = brandProcs.filter(
              (p) => p.operatingRule && p.operatingRule !== 'inherit' && p.operatingRule !== brand.operatingRule
            ).length;

            return (
              <article
                key={brand.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: brand.accentHex }}
                          aria-hidden="true"
                        />
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {brand.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{brand.industry}</span>
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {brand.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(brand)}
                        aria-label={`Edit ${brand.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(brand)}
                        aria-label={`Delete ${brand.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Lead: <span className="text-slate-700 dark:text-slate-200">{brand.accountLead}</span> ·{' '}
                    {brand.slaTier}
                  </p>

                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                    Operating Rule:{' '}
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {ruleMeta?.label}
                    </span>
                    {overrideCount > 0 ? (
                      <span className="text-blue-600 dark:text-blue-400">
                        {' '}
                        · {overrideCount} process override{overrideCount > 1 ? 's' : ''}
                      </span>
                    ) : null}
                  </p>

                  <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Team ({staffCount} {staffCount === 1 ? 'employee' : 'employees'}):
                    </span>{' '}
                    {staffCount === 0
                      ? 'No staff assigned yet'
                      : assignedStaff
                          .slice(0, 5)
                          .map((e) => e.name)
                          .join(', ') +
                        (staffCount > 5 ? ` +${staffCount - 5} more` : '')}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="grid grid-cols-4 gap-5">
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Processes</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {brandProcs.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Pods</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {podCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Staff</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {staffCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">SLA Target</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {brand.targetCoverage}%
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenBrandRoster(brand.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-slate-800"
                    >
                      <CalendarRange className="h-3.5 w-3.5" />
                      Brand Roster
                    </button>
                    <button
                      type="button"
                      onClick={() => openStaffModal(brand)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Assign Staff
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Brand Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Brand' : 'Add Brand'}
        subtitle="Brand operating calendars remain separate from individual employee working days."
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
                Brand Code
              </label>
              <input
                type="text"
                maxLength={6}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="NSR"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Brand Name
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Northstar Retail"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Brand Operating Calendar Rule
            </label>
            <select
              value={form.operatingRule}
              onChange={(e) => setForm({ ...form, operatingRule: e.target.value })}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="365_days">365 Days Operating (Includes Sundays & Public Holidays)</option>
              <option value="except_holidays">Every Day Except Public Holidays</option>
              <option value="sundays_and_holidays_off">Sundays & Public Holidays Off</option>
            </select>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {OPERATING_RULES[form.operatingRule]?.description}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Industry / Vertical
              </label>
              <input
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="E-Commerce & Fulfillment"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Account Lead
              </label>
              <input
                type="text"
                value={form.accountLead}
                onChange={(e) => setForm({ ...form, accountLead: e.target.value })}
                placeholder="Elena Vance"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                SLA Tier
              </label>
              <select
                value={form.slaTier}
                onChange={(e) => setForm({ ...form, slaTier: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="24/7 Operations">24/7 Operations</option>
                <option value="Extended 16x7">Extended 16x7</option>
                <option value="Business Hours">Business Hours</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Coverage (%)
              </label>
              <input
                type="number"
                min="50"
                max="100"
                value={form.targetCoverage}
                onChange={(e) => setForm({ ...form, targetCoverage: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Swatch Color
              </label>
              <input
                type="color"
                value={form.accentHex}
                onChange={(e) => setForm({ ...form, accentHex: e.target.value })}
                className="h-9 w-full cursor-pointer rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950"
              />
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
              {editingId ? 'Save Changes' : 'Add Brand'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Brand Staff Assignment Modal */}
      <Modal
        isOpen={Boolean(staffBrand)}
        onClose={() => setStaffBrand(null)}
        title={staffBrand ? `Assign Employees — ${staffBrand.name}` : ''}
        subtitle="Employees can work across one or multiple brands simultaneously."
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
              const otherBrandsCount = (emp.brandIds || []).filter((id) => id !== staffBrand?.id).length;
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
                  <span className="text-slate-500 dark:text-slate-400">
                    {emp.role}
                    {otherBrandsCount > 0 ? ` · +${otherBrandsCount} brand${otherBrandsCount > 1 ? 's' : ''}` : ''}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStaffBrand(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save Brand Staffing
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteBrand(deleteTarget.id);
        }}
        title="Delete Brand"
        message={
          deleteTarget
            ? `Delete ${deleteTarget.name} (${deleteTarget.code})? Linked employees will have this brand removed from their assignments.`
            : ''
        }
        confirmLabel="Delete Brand"
      />
    </div>
  );
}
