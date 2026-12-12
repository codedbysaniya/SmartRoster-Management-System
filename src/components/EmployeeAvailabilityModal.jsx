import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Modal from './Modal.jsx';
import { WEEKDAYS } from '../data/seedData.js';

function expandDateRange(startIso, endIso) {
  if (!startIso) return [];
  const end = endIso && endIso >= startIso ? endIso : startIso;
  const dates = [];
  const cursor = new Date(`${startIso}T00:00:00`);
  const stop = new Date(`${end}T00:00:00`);
  let guard = 0;
  while (cursor <= stop && guard < 60) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export default function EmployeeAvailabilityModal({
  employee,
  activeMonth = '2026-12',
  onClose,
  onSaveAvailability,
}) {
  const [weeklyOffDays, setWeeklyOffDays] = useState([0, 6]);
  const [plannedLeaves, setPlannedLeaves] = useState([]);
  const [approvedCompOffs, setApprovedCompOffs] = useState([]);

  const [leaveFrom, setLeaveFrom] = useState(`${activeMonth}-15`);
  const [leaveTo, setLeaveTo] = useState(`${activeMonth}-15`);
  const [compDate, setCompDate] = useState(`${activeMonth}-18`);
  const [syncToRoster, setSyncToRoster] = useState(true);

  useEffect(() => {
    if (!employee) return;
    setWeeklyOffDays([...(employee.weeklyOffDays || [0, 6])]);
    setPlannedLeaves([...(employee.plannedLeaves || [])].sort());
    setApprovedCompOffs([...(employee.approvedCompOffs || [])].sort());
    setLeaveFrom(`${activeMonth}-15`);
    setLeaveTo(`${activeMonth}-15`);
    setCompDate(`${activeMonth}-18`);
  }, [employee, activeMonth]);

  if (!employee) return null;

  const toggleWeekday = (dayIdx) => {
    setWeeklyOffDays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleAddLeave = () => {
    const added = expandDateRange(leaveFrom, leaveTo);
    if (added.length === 0) return;
    setPlannedLeaves((prev) => Array.from(new Set([...prev, ...added])).sort());
  };

  const handleAddCompOff = () => {
    if (!compDate) return;
    setApprovedCompOffs((prev) => Array.from(new Set([...prev, compDate])).sort());
  };

  const handleSave = (e) => {
    e.preventDefault();
    onSaveAvailability(
      employee.id,
      {
        weeklyOffDays,
        plannedLeaves,
        approvedCompOffs,
      },
      syncToRoster
    );
    onClose();
  };

  return (
    <Modal
      isOpen={Boolean(employee)}
      onClose={onClose}
      title={`Availability — ${employee.name}`}
      subtitle={`${employee.code} · Employee working days and leave rules are tracked independently from brand operating calendars.`}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSave} className="space-y-5">
        {/* Weekly Off Days */}
        <div>
          <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Employee Weekly Off Days ({weeklyOffDays.length} selected)
          </p>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((wd) => {
              const active = weeklyOffDays.includes(wd.day);
              return (
                <button
                  key={wd.day}
                  type="button"
                  onClick={() => toggleWeekday(wd.day)}
                  className={`rounded-lg border py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {wd.short}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Staggering weekly offs allows 365-day brands and processes to stay staffed every day.
          </p>
        </div>

        {/* Planned Leaves */}
        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Planned Leaves ({plannedLeaves.length} day{plannedLeaves.length === 1 ? '' : 's'})
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">From</label>
              <input
                type="date"
                value={leaveFrom}
                onChange={(e) => {
                  setLeaveFrom(e.target.value);
                  if (e.target.value > leaveTo) setLeaveTo(e.target.value);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">To</label>
              <input
                type="date"
                value={leaveTo}
                min={leaveFrom}
                onChange={(e) => setLeaveTo(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={handleAddLeave}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Leave
            </button>
          </div>

          {plannedLeaves.length > 0 ? (
            <ul className="mt-2.5 max-h-28 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {plannedLeaves.map((iso) => (
                <li key={iso} className="flex items-center justify-between px-3 py-1.5 text-xs">
                  <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">{iso}</span>
                  <button
                    type="button"
                    onClick={() => setPlannedLeaves((prev) => prev.filter((d) => d !== iso))}
                    aria-label={`Remove leave ${iso}`}
                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {/* Approved Comp-Offs */}
        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Approved Comp-Offs ({approvedCompOffs.length} day{approvedCompOffs.length === 1 ? '' : 's'})
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                Comp-Off Date
              </label>
              <input
                type="date"
                value={compDate}
                onChange={(e) => setCompDate(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={handleAddCompOff}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Comp-Off
            </button>
          </div>

          {approvedCompOffs.length > 0 ? (
            <ul className="mt-2.5 max-h-28 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {approvedCompOffs.map((iso) => (
                <li key={iso} className="flex items-center justify-between px-3 py-1.5 text-xs">
                  <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">{iso}</span>
                  <button
                    type="button"
                    onClick={() => setApprovedCompOffs((prev) => prev.filter((d) => d !== iso))}
                    aria-label={`Remove comp-off ${iso}`}
                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <label className="flex cursor-pointer items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-700 dark:border-slate-800 dark:text-slate-300">
          <input
            type="checkbox"
            checked={syncToRoster}
            onChange={(e) => setSyncToRoster(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
          <span>
            Update {activeMonth} roster immediately and detect any affected process coverage gaps
          </span>
        </label>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Save Availability
          </button>
        </div>
      </form>
    </Modal>
  );
}
