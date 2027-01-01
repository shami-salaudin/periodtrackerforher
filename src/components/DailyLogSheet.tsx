import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Check, Trash2, X } from 'lucide-react';
import {
  CRAVING_OPTIONS,
  DailyLog,
  DIGESTION_OPTIONS,
  EXERCISE_TYPES,
  MedicationItem,
  MOOD_OPTIONS,
  PAIN_LOCATIONS,
  PHYSICAL_SYMPTOMS,
  TempUnit,
} from '../types/health';
import { cToF, fToC } from '../lib/analytics';

interface DailyLogSheetProps {
  dateKey: string;
  existingLog?: DailyLog;
  medications: MedicationItem[];
  tempUnit: TempUnit;
  waterUnit: 'L' | 'oz';
  ownerId: string;
  onSave: (log: Omit<DailyLog, 'createdAt' | 'updatedAt'>, markCycleStart: boolean) => Promise<void>;
  onDelete?: (dateKey: string) => Promise<void>;
  onClose: () => void;
  saving?: boolean;
}

type LogTab = 'flow' | 'symptoms' | 'lifestyle' | 'fertility' | 'body' | 'notes';

const TABS: { id: LogTab; label: string }[] = [
  { id: 'flow', label: 'Flow' },
  { id: 'symptoms', label: 'Symptoms' },
  { id: 'lifestyle', label: 'Lifestyle' },
  { id: 'fertility', label: 'Fertility' },
  { id: 'body', label: 'Body' },
  { id: 'notes', label: 'Meds & Notes' },
];

export function DailyLogSheet({
  dateKey,
  existingLog,
  medications,
  tempUnit,
  waterUnit,
  ownerId,
  onSave,
  onDelete,
  onClose,
  saving = false,
}: DailyLogSheetProps) {
  const [tab, setTab] = useState<LogTab>('flow');
  const [markCycleStart, setMarkCycleStart] = useState(false);

  const [draft, setDraft] = useState<Omit<DailyLog, 'createdAt' | 'updatedAt'>>(() => ({
    ownerId,
    dateKey,
    flow: existingLog?.flow || 'none',
    clots: existingLog?.clots ?? false,
    flowColor: existingLog?.flowColor || 'none',
    painLevel: existingLog?.painLevel ?? 0,
    painLocations: existingLog?.painLocations || [],
    symptoms: existingLog?.symptoms || [],
    moods: existingLog?.moods || [],
    energy: existingLog?.energy ?? 3,
    stress: existingLog?.stress ?? 2,
    sleepHours: existingLog?.sleepHours,
    sleepQuality: existingLog?.sleepQuality ?? 3,
    waterMl: existingLog?.waterMl,
    exerciseType: existingLog?.exerciseType || 'Rest day',
    exerciseMinutes: existingLog?.exerciseMinutes ?? 0,
    exerciseIntensity: existingLog?.exerciseIntensity || 'none',
    caffeineCups: existingLog?.caffeineCups ?? 0,
    bbtC: existingLog?.bbtC,
    bbtTime: existingLog?.bbtTime || '06:45',
    cervicalMucus: existingLog?.cervicalMucus || 'none',
    lhTest: existingLog?.lhTest || 'none',
    ovulationPain: existingLog?.ovulationPain ?? false,
    intimacy: existingLog?.intimacy || 'none',
    libido: existingLog?.libido ?? 3,
    cravings: existingLog?.cravings || [],
    skin: existingLog?.skin || 'none',
    digestion: existingLog?.digestion || [],
    medicationsTaken: existingLog?.medicationsTaken || [],
    notes: existingLog?.notes || '',
  }));

  const [bbtText, setBbtText] = useState(() => {
    if (!existingLog?.bbtC) return '';
    return tempUnit === 'F' ? cToF(existingLog.bbtC).toFixed(2) : existingLog.bbtC.toFixed(2);
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggleMulti = (field: 'painLocations' | 'symptoms' | 'moods' | 'cravings' | 'digestion' | 'medicationsTaken', val: string) => {
    setDraft((prev) => {
      const list = prev[field] || [];
      return {
        ...prev,
        [field]: list.includes(val) ? list.filter((x) => x !== val) : [...list, val],
      };
    });
  };

  const handleSubmit = async () => {
    let bbtC: number | undefined = undefined;
    const parsed = parseFloat(bbtText);
    if (!Number.isNaN(parsed)) {
      const rawC = tempUnit === 'F' ? fToC(parsed) : parsed;
      if (rawC >= 34 && rawC <= 41) bbtC = Number(rawC.toFixed(2));
    }

    await onSave(
      {
        ...draft,
        bbtC,
        exerciseIntensity:
          draft.exerciseType === 'Rest day' || !draft.exerciseMinutes
            ? 'none'
            : draft.exerciseIntensity === 'none'
            ? 'moderate'
            : draft.exerciseIntensity,
      },
      markCycleStart && (draft.flow === 'light' || draft.flow === 'medium' || draft.flow === 'heavy'),
    );
  };

  const prettyDate = format(parseISO(dateKey), 'EEEE, MMM d, yyyy');
  const activeMeds = medications.filter((m) => m.active);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2420]/40 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-[#E8DFD5] rounded-t-3xl md:rounded-2xl max-h-[92vh] flex flex-col animate-sheet-up">
        {/* Grab bar on mobile */}
        <div className="md:hidden w-10 h-1.5 bg-[#DFD5CA] rounded-full mx-auto mt-2.5" />

        {/* Header */}
        <div className="px-6 pt-4 pb-3 border-b border-[#EFE7DD] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono-nums text-[#6B5F56]">{prettyDate}</p>
            <h2 className="font-display text-2xl text-[#2B2420]">Daily check-in</h2>
          </div>
          <div className="flex items-center gap-2">
            {existingLog && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(dateKey)}
                aria-label="Delete this day's log"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#6B5F56] hover:text-[#964555] hover:bg-[#F9EBEF] transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close daily log"
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#6B5F56] hover:bg-[#F3ECE3] hover:text-[#2B2420] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Interactive Tab Selector */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-[#EFE7DD] overflow-x-auto no-scrollbar">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F3ECE3] rounded-lg">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 min-h-[36px] transition-colors ${
                  tab === t.id
                    ? 'bg-white text-[#2B2420] shadow-xs'
                    : 'text-[#6B5F56] hover:text-[#2B2420]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {tab === 'flow' && (
            <>
              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2.5">Menstrual flow</span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { id: 'none', label: 'None' },
                    { id: 'spotting', label: 'Spotting' },
                    { id: 'light', label: 'Light' },
                    { id: 'medium', label: 'Medium' },
                    { id: 'heavy', label: 'Heavy' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, flow: opt.id as DailyLog['flow'] })}
                      className={`px-3 py-3 rounded-xl border text-sm font-medium transition-colors min-h-[48px] ${
                        draft.flow === opt.id
                          ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {draft.flow !== 'none' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Flow color</span>
                      <select
                        value={draft.flowColor || 'bright-red'}
                        onChange={(e) => setDraft({ ...draft, flowColor: e.target.value as DailyLog['flowColor'] })}
                        className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                      >
                        <option value="bright-red">Bright red</option>
                        <option value="dark-red">Dark red</option>
                        <option value="brown">Brown</option>
                        <option value="pink">Pink / light</option>
                      </select>
                    </label>

                    <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] self-end min-h-[44px]">
                      <span className="text-sm text-[#2B2420]">Notable blood clots</span>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.clots)}
                        onChange={(e) => setDraft({ ...draft, clots: e.target.checked })}
                        className="w-5 h-5 accent-[#B85D6E]"
                      />
                    </div>
                  </div>

                  {(draft.flow === 'light' || draft.flow === 'medium' || draft.flow === 'heavy') && (
                    <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F9EBEF]/60 border border-[#E9CFD6] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={markCycleStart}
                        onChange={(e) => setMarkCycleStart(e.target.checked)}
                        className="w-5 h-5 accent-[#B85D6E] mt-0.5 shrink-0"
                      />
                      <span>
                        <span className="text-sm font-medium text-[#2B2420] block">
                          Mark {format(parseISO(dateKey), 'MMM d')} as Cycle Day 1 (new period)
                        </span>
                        <span className="text-xs text-[#6B5F56]">
                          Automatically starts a new cycle record and updates your upcoming predictions.
                        </span>
                      </span>
                    </label>
                  )}
                </>
              )}

              <div className="pt-2 border-t border-[#EFE7DD] grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-[#2B2420]">Quick pain score</span>
                    <span className="font-mono-nums text-sm font-medium text-[#B85D6E]">{draft.painLevel}/10</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    value={draft.painLevel}
                    onChange={(e) => setDraft({ ...draft, painLevel: Number(e.target.value) })}
                    className="w-full accent-[#B85D6E]"
                  />
                </div>
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-2">Quick energy (1–5)</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDraft({ ...draft, energy: n })}
                        className={`rounded-lg border text-sm font-mono-nums min-h-[42px] transition-colors ${
                          draft.energy === n
                            ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A] font-medium'
                            : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'symptoms' && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[#2B2420]">Pain level (0–10)</span>
                  <span className="font-mono-nums text-sm font-medium text-[#B85D6E]">{draft.painLevel} / 10</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={draft.painLevel}
                  onChange={(e) => setDraft({ ...draft, painLevel: Number(e.target.value) })}
                  className="w-full accent-[#B85D6E]"
                />
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Pain locations</span>
                <div className="flex flex-wrap gap-2">
                  {PAIN_LOCATIONS.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => toggleMulti('painLocations', loc)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium min-h-[38px] transition-colors ${
                        (draft.painLocations || []).includes(loc)
                          ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Physical symptoms</span>
                <div className="flex flex-wrap gap-2">
                  {PHYSICAL_SYMPTOMS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => toggleMulti('symptoms', sym)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium min-h-[38px] transition-colors ${
                        (draft.symptoms || []).includes(sym)
                          ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Mood &amp; emotional state</span>
                <div className="flex flex-wrap gap-2">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleMulti('moods', m)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium min-h-[38px] transition-colors ${
                        (draft.moods || []).includes(m)
                          ? 'bg-[#F2ECF1] border-[#6E506B] text-[#563B54]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'lifestyle' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Sleep duration (hours)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={24}
                    placeholder="7.5"
                    value={draft.sleepHours ?? ''}
                    onChange={(e) =>
                      setDraft({ ...draft, sleepHours: e.target.value === '' ? undefined : Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Sleep quality (1–5)</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDraft({ ...draft, sleepQuality: n })}
                        className={`rounded-lg border text-sm font-mono-nums min-h-[44px] ${
                          (draft.sleepQuality ?? 3) === n
                            ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A] font-medium'
                            : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">
                    Water intake ({waterUnit === 'oz' ? 'oz' : 'ml'})
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    step={waterUnit === 'oz' ? 4 : 100}
                    placeholder={waterUnit === 'oz' ? '72' : '2200'}
                    value={
                      draft.waterMl === undefined
                        ? ''
                        : waterUnit === 'oz'
                        ? Math.round(draft.waterMl / 29.5735)
                        : draft.waterMl
                    }
                    onChange={(e) => {
                      if (e.target.value === '') {
                        setDraft({ ...draft, waterMl: undefined });
                      } else {
                        const v = Number(e.target.value);
                        setDraft({
                          ...draft,
                          waterMl: waterUnit === 'oz' ? Math.round(v * 29.5735) : v,
                        });
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>

                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Stress level (1–5)</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDraft({ ...draft, stress: n })}
                        className={`rounded-lg border text-sm font-mono-nums min-h-[44px] ${
                          draft.stress === n
                            ? 'bg-[#F7EFE5] border-[#A8743E] text-[#7A5127] font-medium'
                            : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Movement / exercise type</span>
                  <select
                    value={draft.exerciseType || 'Rest day'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        exerciseType: e.target.value,
                        exerciseMinutes: e.target.value === 'Rest day' ? 0 : draft.exerciseMinutes || 30,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                  >
                    {EXERCISE_TYPES.map((ex) => (
                      <option key={ex} value={ex}>{ex}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Minutes</span>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={draft.exerciseMinutes ?? 0}
                    onChange={(e) => setDraft({ ...draft, exerciseMinutes: Number(e.target.value) || 0 })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Intensity</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['none', 'light', 'moderate', 'intense'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDraft({ ...draft, exerciseIntensity: lvl })}
                        className={`rounded-lg border text-xs font-medium capitalize min-h-[40px] ${
                          draft.exerciseIntensity === lvl
                            ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                            : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Caffeine (cups)</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={draft.caffeineCups ?? 0}
                    onChange={(e) => setDraft({ ...draft, caffeineCups: Number(e.target.value) || 0 })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>
              </div>
            </>
          )}

          {tab === 'fertility' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">
                    Basal body temperature (°{tempUnit})
                  </span>
                  <input
                    type="number"
                    step={0.01}
                    placeholder={tempUnit === 'C' ? '36.32' : '97.38'}
                    value={bbtText}
                    onChange={(e) => setBbtText(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Measured at</span>
                  <input
                    type="time"
                    value={draft.bbtTime || '06:45'}
                    onChange={(e) => setDraft({ ...draft, bbtTime: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Cervical mucus</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'none', label: 'Not checked' },
                    { id: 'dry', label: 'Dry' },
                    { id: 'sticky', label: 'Sticky' },
                    { id: 'creamy', label: 'Creamy' },
                    { id: 'watery', label: 'Watery' },
                    { id: 'egg-white', label: 'Egg-white (fertile)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, cervicalMucus: opt.id as DailyLog['cervicalMucus'] })}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-medium text-left min-h-[44px] transition-colors ${
                        draft.cervicalMucus === opt.id
                          ? 'bg-[#F2ECF1] border-[#6E506B] text-[#563B54]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">LH ovulation test strip</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'none', label: 'Not taken' },
                    { id: 'negative', label: 'Negative' },
                    { id: 'high', label: 'High' },
                    { id: 'peak', label: 'Peak (+)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, lhTest: opt.id as DailyLog['lhTest'] })}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-medium min-h-[44px] transition-colors ${
                        draft.lhTest === opt.id
                          ? 'bg-[#F2ECF1] border-[#6E506B] text-[#563B54]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between p-4 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] cursor-pointer">
                <span className="text-sm text-[#2B2420]">One-sided ovulation pain (mittelschmerz)</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft.ovulationPain)}
                  onChange={(e) => setDraft({ ...draft, ovulationPain: e.target.checked })}
                  className="w-5 h-5 accent-[#6E506B]"
                />
              </label>
            </>
          )}

          {tab === 'body' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-2">Intimacy</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'none', label: 'None' },
                      { id: 'protected', label: 'Protected' },
                      { id: 'unprotected', label: 'Unprotected' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft({ ...draft, intimacy: opt.id as DailyLog['intimacy'] })}
                        className={`px-2 py-2.5 rounded-lg border text-xs font-medium min-h-[42px] ${
                          draft.intimacy === opt.id
                            ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                            : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-2">Libido (1–5)</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDraft({ ...draft, libido: n })}
                        className={`rounded-lg border text-sm font-mono-nums min-h-[42px] ${
                          (draft.libido ?? 3) === n
                            ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555] font-medium'
                            : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Skin condition</span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {(['none', 'clear', 'glowy', 'dry', 'oily', 'breakout'] as const).map((sk) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => setDraft({ ...draft, skin: sk })}
                      className={`rounded-lg border text-xs font-medium capitalize min-h-[40px] ${
                        draft.skin === sk
                          ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      {sk === 'none' ? 'Skip' : sk}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Cravings &amp; appetite</span>
                <div className="flex flex-wrap gap-2">
                  {CRAVING_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleMulti('cravings', c)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium min-h-[38px] ${
                        (draft.cravings || []).includes(c)
                          ? 'bg-[#F7EFE5] border-[#A8743E] text-[#7A5127]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Digestion</span>
                <div className="flex flex-wrap gap-2">
                  {DIGESTION_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleMulti('digestion', d)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium min-h-[38px] ${
                        (draft.digestion || []).includes(d)
                          ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'notes' && (
            <>
              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Medications &amp; supplements taken</span>
                {activeMeds.length === 0 ? (
                  <p className="text-xs text-[#6B5F56] bg-[#FAF6F1] border border-[#E8DFD5] rounded-xl p-4">
                    No active medications or supplements added yet. Add them in the Reminders tab to check them off daily.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeMeds.map((med) => {
                      const checked = (draft.medicationsTaken || []).includes(med.id);
                      return (
                        <button
                          key={med.id}
                          type="button"
                          onClick={() => toggleMulti('medicationsTaken', med.id)}
                          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors min-h-[52px] ${
                            checked
                              ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2B2420]'
                              : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-medium">{med.name}</p>
                            <p className="text-xs text-[#6B5F56]">
                              {[med.dosage, med.frequency].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                              checked
                                ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white'
                                : 'border-[#CFC5BA]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Personal note or context</span>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={draft.notes || ''}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Travel, illness, big workout, stress trigger, or anything worth remembering for your next doctor visit..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm focus:border-[#B85D6E] focus:outline-none"
                />
                <span className="text-[11px] text-[#6B5F56] block text-right mt-1 font-mono-nums">
                  {(draft.notes || '').length} / 1000
                </span>
              </label>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#EFE7DD] flex items-center justify-between gap-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg text-sm font-medium text-[#6B5F56] hover:text-[#2B2420] hover:bg-[#F3ECE3] min-h-[44px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors disabled:opacity-60 min-h-[44px]"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save daily log'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
