import { useEffect, useMemo, useState } from 'react';
import { CalendarRange, CheckCircle2, PauseCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import Modal from './Modal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';

const EMPTY_POD = {
  name: '',
  brandId: '',
  processId: '',
  leadEmployeeId: '',
  targetHeadcount: 3,
  defaultShift: 'M',
  status: 'Active',
  memberIds: [],
};

export default function PodsView({
  pods,
  brands,
  processes,
  employees,
  onSavePod,
  onDeletePod,
  onAssignPodLead,
  onOpenPodInRoster,
  externalCreateTrigger,
  onClearExternalCreate,
}) {
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_POD);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const brandMap = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b])), [brands]);
  const processMap = useMemo(() => Object.fromEntries(processes.map((p) => [p.id, p])), [processes]);
  const empMap = useMemo(() => Object.fromEntries(employees.map((e) => [e.id, e])), [employees]);

  const openCreateModal = () => {
    const firstBrand = brands[0]?.id || '';
    const firstProc = processes.find((p) => p.brandId === firstBrand)?.id || processes[0]?.id || '';
    setEditingId(null);
    setForm({
      ...EMPTY_POD,
      brandId: firstBrand,
      processId: firstProc,
      leadEmployeeId: employees[0]?.id || '',
      memberIds: [],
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

  const openEditModal = (pod) => {
    const currentMembers = employees.filter((e) => e.podId === pod.id).map((e) => e.id);
    setEditingId(pod.id);
    setForm({
      ...pod,
      memberIds: currentMembers,
    });
    setFormError('');
    setModalOpen(true);
  };

  const filteredPods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pods.filter((pod) => {
      if (brandFilter !== 'All' && pod.brandId !== brandFilter) return false;
      if (!q) return true;
      const brandName = brandMap[pod.brandId]?.name.toLowerCase() || '';
      const procName = processMap[pod.processId]?.name.toLowerCase() || '';
      return pod.name.toLowerCase().includes(q) || brandName.includes(q) || procName.includes(q);
    });
  }, [pods, search, brandFilter, brandMap, processMap]);

  const toggleMember = (empId) => {
    setForm((prev) => {
      const exists = prev.memberIds.includes(empId);
      return {
        ...prev,
        memberIds: exists ? prev.memberIds.filter((id) => id !== empId) : [...prev.memberIds, empId],
      };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Pod name is required.');
      return;
    }

    // Ensure assigned pod lead is also included in memberIds if selected
    const memberSet = new Set(form.memberIds);
    if (form.leadEmployeeId) {
      memberSet.add(form.leadEmployeeId);
    }

    const podPayload = {
      id: editingId || `pod-${Date.now()}`,
      name: form.name.trim(),
      brandId: form.brandId,
      processId: form.processId,
      leadEmployeeId: form.leadEmployeeId,
      targetHeadcount: Math.max(1, Math.min(30, Number(form.targetHeadcount) || 3)),
      defaultShift: form.defaultShift,
      status: form.status,
    };

    onSavePod(podPayload, Array.from(memberSet));
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pods, brands, processes..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
            />
          </div>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Filter pods by brand"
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

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Create Pod
        </button>
      </div>

      {filteredPods.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No pods found</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Group employees into a pod to track shift coverage against process SLAs.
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
              Create Pod
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredPods.map((pod) => {
            const brand = brandMap[pod.brandId];
            const proc = processMap[pod.processId];
            const members = employees.filter((e) => e.podId === pod.id);

            return (
              <article
                key={pod.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {brand?.name || 'Unassigned'} · {proc?.name || 'Unassigned'}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {pod.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(pod)}
                        aria-label={`Edit ${pod.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(pod)}
                        aria-label={`Delete ${pod.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <label className="inline-flex items-center gap-1.5">
                      <span>Pod Lead:</span>
                      <select
                        value={pod.leadEmployeeId || ''}
                        onChange={(e) => onAssignPodLead(pod.id, e.target.value)}
                        aria-label={`Assign lead for ${pod.name}`}
                        className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="">Unassigned</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <span>
                      Default Shift: <span className="font-mono font-semibold">{pod.defaultShift}</span>
                    </span>
                    <span className="tabular-nums">
                      Capacity:{' '}
                      <span className="font-mono font-semibold">
                        {members.length} / {pod.targetHeadcount}
                      </span>
                    </span>
                    {pod.status === 'Active' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <PauseCircle className="h-3.5 w-3.5" />
                        Paused
                      </span>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Assigned Members ({members.length})
                    </p>
                    {members.length === 0 ? (
                      <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
                        No employees assigned yet. Edit pod to add team members.
                      </p>
                    ) : (
                      <ul className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                        {members.map((m) => {
                          const isLead = pod.leadEmployeeId === m.id;
                          const brandCount = (m.brandIds || []).length;
                          return (
                            <li key={m.id} className="flex items-center justify-between py-1.5">
                              <span className="text-slate-800 dark:text-slate-200">
                                <span className="font-mono text-slate-400 dark:text-slate-500">{m.code}</span>{' '}
                                · {m.name}
                                {isLead ? ' · Lead' : ''}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {m.role}
                                {brandCount > 1 ? ` · ${brandCount} brands` : ''} · {m.status}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openEditModal(pod)}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                  >
                    Manage Members
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPodInRoster(pod.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    <CalendarRange className="h-3.5 w-3.5" />
                    Open Pod in Monthly Roster
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Pod' : 'Create Pod'}
        subtitle="Link a team pod to a brand, process, pod lead, and assigned staff."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {formError}
            </p>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Pod Name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Alpha Escalation Pod"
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
                onChange={(e) => {
                  const brandId = e.target.value;
                  const firstProc = processes.find((p) => p.brandId === brandId)?.id || form.processId;
                  setForm({ ...form, brandId, processId: firstProc });
                }}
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
                Process
              </label>
              <select
                value={form.processId}
                onChange={(e) => setForm({ ...form, processId: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {(processes.some((p) => p.brandId === form.brandId)
                  ? processes.filter((p) => p.brandId === form.brandId)
                  : processes
                ).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Pod Lead
              </label>
              <select
                value={form.leadEmployeeId}
                onChange={(e) => setForm({ ...form, leadEmployeeId: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Default Shift
              </label>
              <select
                value={form.defaultShift}
                onChange={(e) => setForm({ ...form, defaultShift: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="M">M — Morning</option>
                <option value="A">A — Afternoon</option>
                <option value="N">N — Night</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Headcount
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={form.targetHeadcount}
                onChange={(e) => setForm({ ...form, targetHeadcount: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              Assign Employees ({form.memberIds.length} selected)
            </p>
            <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 dark:border-slate-700 dark:divide-slate-800">
              {employees.map((emp) => {
                const checked = form.memberIds.includes(emp.id);
                return (
                  <label
                    key={emp.id}
                    className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(emp.id)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <span className="font-mono text-slate-400">{emp.code}</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">{emp.name}</span>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">{emp.role}</span>
                  </label>
                );
              })}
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
              {editingId ? 'Save Pod' : 'Create Pod'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeletePod(deleteTarget.id);
        }}
        title="Delete Pod"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Assigned employees will become unassigned until added to another pod.`
            : ''
        }
        confirmLabel="Delete Pod"
      />
    </div>
  );
}
