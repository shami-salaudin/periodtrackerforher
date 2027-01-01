import { useState } from 'react';
import { format } from 'date-fns';
import { Trash2, X } from 'lucide-react';
import { CycleRecord, TypicalFlow } from '../types/health';

interface CycleModalProps {
  cycle?: CycleRecord;
  defaultPeriodLength: number;
  ownerId: string;
  onSave: (cycle: Omit<CycleRecord, 'createdAt' | 'updatedAt'>, isExisting: boolean) => Promise<void>;
  onDelete?: (cycleId: string) => Promise<void>;
  onClose: () => void;
  saving?: boolean;
}

export function CycleModal({
  cycle,
  defaultPeriodLength,
  ownerId,
  onSave,
  onDelete,
  onClose,
  saving = false,
}: CycleModalProps) {
  const [startDate, setStartDate] = useState(cycle?.startDate || format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(cycle?.endDate || '');
  const [periodLength, setPeriodLength] = useState<number>(cycle?.periodLength || defaultPeriodLength);
  const [overallFlow, setOverallFlow] = useState<TypicalFlow>(cycle?.overallFlow || 'moderate');
  const [peakPain, setPeakPain] = useState<number>(cycle?.peakPain ?? 4);
  const [ovulationDate, setOvulationDate] = useState(cycle?.ovulationDate || '');
  const [notes, setNotes] = useState(cycle?.notes || '');
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setErr('Please enter a valid period start date.');
      return;
    }
    if (endDate && endDate < startDate) {
      setErr('End date cannot be before start date.');
      return;
    }
    setErr(null);
    await onSave(
      {
        id: cycle?.id || `cyc-${startDate.replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6)}`,
        ownerId,
        startDate,
        endDate: endDate || undefined,
        periodLength: Math.min(25, Math.max(1, periodLength || defaultPeriodLength)),
        overallFlow,
        peakPain: Math.min(10, Math.max(0, peakPain)),
        ovulationDate: ovulationDate || undefined,
        notes: notes.trim().slice(0, 600),
      },
      Boolean(cycle),
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2420]/40 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="w-full max-w-lg bg-white border border-[#E8DFD5] rounded-t-3xl md:rounded-2xl p-6 space-y-5 animate-sheet-up"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-[#2B2420]">
            {cycle ? 'Edit cycle record' : 'Add period cycle'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cycle editor"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#6B5F56] hover:bg-[#F3ECE3]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Period start date</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] text-sm font-mono-nums min-h-[44px]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Period end date (optional)</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] text-sm font-mono-nums min-h-[44px]"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Bleed days</span>
            <input
              type="number"
              min={1}
              max={20}
              value={periodLength}
              onChange={(e) => setPeriodLength(Number(e.target.value) || 5)}
              className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] text-sm font-mono-nums min-h-[44px]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Overall flow</span>
            <select
              value={overallFlow}
              onChange={(e) => setOverallFlow(e.target.value as TypicalFlow)}
              className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
            >
              <option value="light">Light</option>
              <option value="moderate">Moderate</option>
              <option value="heavy">Heavy</option>
              <option value="varies">Varies</option>
            </select>
          </label>
        </div>

        <div>
          <div className="flex justify-between mb-1.5">
            <span className="text-xs font-medium text-[#2B2420]">Peak pain during period</span>
            <span className="font-mono-nums text-xs font-medium text-[#B85D6E]">{peakPain} / 10</span>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            value={peakPain}
            onChange={(e) => setPeakPain(Number(e.target.value))}
            className="w-full accent-[#B85D6E]"
          />
        </div>

        <label className="block">
          <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Estimated ovulation date (optional)</span>
          <input
            type="date"
            value={ovulationDate}
            onChange={(e) => setOvulationDate(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] text-sm font-mono-nums min-h-[44px]"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Cycle notes</span>
          <textarea
            rows={2}
            maxLength={600}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Travel, illness, stress spikes, or unusual symptoms..."
            className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] text-sm"
          />
        </label>

        {err && <p className="text-xs text-[#964555]">{err}</p>}

        <div className="flex items-center justify-between pt-2 border-t border-[#EFE7DD]">
          {cycle && onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(cycle.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#964555] hover:bg-[#F9EBEF] min-h-[40px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[#6B5F56] hover:bg-[#F3ECE3] min-h-[42px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] disabled:opacity-60 min-h-[42px]"
            >
              {saving ? 'Saving...' : 'Save cycle'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
