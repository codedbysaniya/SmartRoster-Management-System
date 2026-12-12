import { useMemo, useState } from 'react';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import Modal from './Modal.jsx';

export default function PublicHolidaysModal({
  isOpen,
  onClose,
  publicHolidays,
  onAddHoliday,
  onDeleteHoliday,
}) {
  const [date, setDate] = useState('2026-12-31');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const sortedHolidays = useMemo(
    () => [...publicHolidays].sort((a, b) => a.date.localeCompare(b.date)),
    [publicHolidays]
  );

  const handleAdd = (e) => {
    e.preventDefault();
    if (!date || !name.trim()) {
      setError('Both holiday date and name are required.');
      return;
    }
    if (publicHolidays.some((h) => h.date === date)) {
      setError(`A public holiday already exists on ${date}.`);
      return;
    }
    onAddHoliday({
      id: `hol-${Date.now()}`,
      date,
      name: name.trim(),
    });
    setName('');
    setError('');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Public Holidays Calendar"
      subtitle="Applies to brands and processes configured with holiday-off operating rules."
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        <form onSubmit={handleAdd} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          {error ? (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Holiday Name
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="New Year's Eve"
                  className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </div>
          </div>
        </form>

        <div>
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Configured Holidays ({sortedHolidays.length})
          </p>
          {sortedHolidays.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No public holidays configured.
            </div>
          ) : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {sortedHolidays.map((hol) => (
                <li key={hol.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <div className="flex items-center gap-3">
                    <CalendarDays className="h-4 w-4 text-slate-400" />
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{hol.name}</p>
                      <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {hol.date}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteHoliday(hol.id)}
                    aria-label={`Remove ${hol.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
