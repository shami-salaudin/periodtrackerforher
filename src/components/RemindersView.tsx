import { useState } from 'react';
import { Bell, Pill, Plus, Trash2 } from 'lucide-react';
import { PHASE_CARE_GUIDES } from '../lib/careContent';
import {
  CyclePhase,
  MedicationCategory,
  MedicationItem,
  PHASE_META,
  ReminderCategory,
  ReminderItem,
  ReminderTrigger,
} from '../types/health';

interface RemindersViewProps {
  ownerId: string;
  currentPhase: CyclePhase;
  medications: MedicationItem[];
  reminders: ReminderItem[];
  onSaveMedication: (med: Omit<MedicationItem, 'createdAt' | 'updatedAt'>, isExisting: boolean) => Promise<void>;
  onDeleteMedication: (id: string) => Promise<void>;
  onSaveReminder: (rem: Omit<ReminderItem, 'createdAt' | 'updatedAt'>, isExisting: boolean) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
}

export function RemindersView({
  ownerId,
  currentPhase,
  medications,
  reminders,
  onSaveMedication,
  onDeleteMedication,
  onSaveReminder,
  onDeleteReminder,
}: RemindersViewProps) {
  const [careTab, setCareTab] = useState<CyclePhase>(currentPhase);

  // Add Reminder form state
  const [showRemForm, setShowRemForm] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remCat, setRemCat] = useState<ReminderCategory>('self-care');
  const [remTrigger, setRemTrigger] = useState<ReminderTrigger>('daily');
  const [remOffset, setRemOffset] = useState(3);
  const [remPhase, setRemPhase] = useState<CyclePhase | 'any'>('luteal');
  const [remTime, setRemTime] = useState('09:00');
  const [remNotes, setRemNotes] = useState('');

  // Add Medication form state
  const [showMedForm, setShowMedForm] = useState(false);
  const [medName, setMedName] = useState('');
  const [medCat, setMedCat] = useState<MedicationCategory>('supplement');
  const [medDosage, setMedDosage] = useState('');
  const [medFreq, setMedFreq] = useState('Daily');
  const [medTime, setMedTime] = useState('08:30');
  const [medNotes, setMedNotes] = useState('');

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    await onSaveReminder(
      {
        id: `rem-${Date.now().toString(36)}`,
        ownerId,
        title: remTitle.trim().slice(0, 100),
        category: remCat,
        trigger: remTrigger,
        offsetDays: remTrigger === 'days-before-period' ? remOffset : 0,
        targetPhase: remTrigger === 'phase' ? remPhase : 'any',
        timeOfDay: remTime || '09:00',
        enabled: true,
        notes: remNotes.trim().slice(0, 240),
      },
      false,
    );
    setRemTitle('');
    setRemNotes('');
    setShowRemForm(false);
  };

  const handleAddMed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    await onSaveMedication(
      {
        id: `med-${Date.now().toString(36)}`,
        ownerId,
        name: medName.trim().slice(0, 80),
        category: medCat,
        dosage: medDosage.trim().slice(0, 60),
        frequency: medFreq.trim().slice(0, 60) || 'Daily',
        reminderTime: medTime,
        active: true,
        notes: medNotes.trim().slice(0, 240),
      },
      false,
    );
    setMedName('');
    setMedDosage('');
    setMedNotes('');
    setShowMedForm(false);
  };

  const selectedGuide = PHASE_CARE_GUIDES[careTab];
  const selectedMeta = PHASE_META[careTab];

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <p className="text-xs text-[#6B5F56]">Daily care, supplements &amp; cycle guidance</p>
        <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] mt-1">
          Reminders &amp; care library
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Custom Reminders */}
        <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#B85D6E]" />
              <h2 className="font-display text-xl text-[#2B2420]">Custom reminders</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowRemForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F9EBEF] text-[#964555] text-xs font-medium hover:bg-[#F3DDE4] min-h-[36px]"
            >
              <Plus className="w-3.5 h-3.5" />
              Add reminder
            </button>
          </div>

          {showRemForm && (
            <form onSubmit={handleAddReminder} className="p-4 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] space-y-3">
              <input
                type="text"
                required
                maxLength={100}
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Reminder title (e.g. Pack period care kit)"
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[42px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={remCat}
                  onChange={(e) => setRemCat(e.target.value as ReminderCategory)}
                  className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs min-h-[40px]"
                >
                  <option value="period">Period</option>
                  <option value="fertile">Fertile window</option>
                  <option value="bbt">Morning BBT</option>
                  <option value="hydration">Hydration</option>
                  <option value="medication">Medication</option>
                  <option value="self-care">Self-care</option>
                </select>
                <input
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs font-mono-nums min-h-[40px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={remTrigger}
                  onChange={(e) => setRemTrigger(e.target.value as ReminderTrigger)}
                  className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs min-h-[40px]"
                >
                  <option value="daily">Every day</option>
                  <option value="days-before-period">Days before period</option>
                  <option value="phase">During specific phase</option>
                </select>
                {remTrigger === 'days-before-period' ? (
                  <input
                    type="number"
                    min={0}
                    max={14}
                    value={remOffset}
                    onChange={(e) => setRemOffset(Number(e.target.value) || 0)}
                    className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs font-mono-nums min-h-[40px]"
                  />
                ) : remTrigger === 'phase' ? (
                  <select
                    value={remPhase}
                    onChange={(e) => setRemPhase(e.target.value as CyclePhase)}
                    className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs min-h-[40px]"
                  >
                    <option value="menstrual">Menstrual</option>
                    <option value="follicular">Follicular</option>
                    <option value="ovulatory">Ovulatory</option>
                    <option value="luteal">Luteal</option>
                  </select>
                ) : (
                  <span className="text-[11px] text-[#6B5F56] flex items-center px-1">Shown on Today view</span>
                )}
              </div>
              <input
                type="text"
                maxLength={240}
                value={remNotes}
                onChange={(e) => setRemNotes(e.target.value)}
                placeholder="Optional gentle note"
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs min-h-[40px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRemForm(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-[#6B5F56] hover:bg-[#EFE7DD]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555]"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {reminders.length === 0 ? (
            <p className="text-xs text-[#6B5F56] py-6 text-center">
              No custom reminders set yet. Add reminders for period prep, morning BBT, or hydration.
            </p>
          ) : (
            <div className="divide-y divide-[#F3ECE3]">
              {reminders.map((rem) => (
                <div key={rem.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${rem.enabled ? 'text-[#2B2420]' : 'text-[#6B5F56] line-through'}`}>
                      {rem.title}
                    </p>
                    <p className="text-xs text-[#6B5F56] mt-0.5 capitalize">
                      {rem.trigger === 'daily'
                        ? 'Daily'
                        : rem.trigger === 'days-before-period'
                        ? `${rem.offsetDays ?? 3}d before period`
                        : `${rem.targetPhase} phase`}{' '}
                      · <span className="font-mono-nums">{rem.timeOfDay}</span>
                    </p>
                    {rem.notes && <p className="text-xs text-[#6B5F56] mt-1">{rem.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rem.enabled}
                      onClick={() => onSaveReminder({ ...rem, enabled: !rem.enabled }, true)}
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                        rem.enabled ? 'bg-[#4E6E5B]' : 'bg-[#D6CBC0]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          rem.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(rem.id)}
                      aria-label={`Delete ${rem.title}`}
                      className="p-1.5 rounded-lg text-[#6B5F56] hover:text-[#964555] hover:bg-[#F9EBEF]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Medications & Supplements */}
        <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Pill className="w-4 h-4 text-[#4E6E5B]" />
              <h2 className="font-display text-xl text-[#2B2420]">Medications &amp; supplements</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowMedForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF1EC] text-[#2F4A3A] text-xs font-medium hover:bg-[#DCE9DF] min-h-[36px]"
            >
              <Plus className="w-3.5 h-3.5" />
              Add item
            </button>
          </div>

          {showMedForm && (
            <form onSubmit={handleAddMed} className="p-4 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] space-y-3">
              <input
                type="text"
                required
                maxLength={80}
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                placeholder="Name (e.g. Magnesium glycinate, Iron, Birth control)"
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[42px]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={medCat}
                  onChange={(e) => setMedCat(e.target.value as MedicationCategory)}
                  className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs min-h-[40px]"
                >
                  <option value="supplement">Supplement</option>
                  <option value="medication">Medication</option>
                  <option value="contraceptive">Contraceptive</option>
                </select>
                <input
                  type="text"
                  maxLength={60}
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  placeholder="Dosage (e.g. 300 mg)"
                  className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs min-h-[40px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={medFreq}
                  onChange={(e) => setMedFreq(e.target.value)}
                  placeholder="Frequency (e.g. Daily)"
                  className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs min-h-[40px]"
                />
                <input
                  type="time"
                  value={medTime}
                  onChange={(e) => setMedTime(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs font-mono-nums min-h-[40px]"
                />
              </div>
              <input
                type="text"
                maxLength={240}
                value={medNotes}
                onChange={(e) => setMedNotes(e.target.value)}
                placeholder="Notes (e.g. take with vitamin C)"
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-xs min-h-[40px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMedForm(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-[#6B5F56] hover:bg-[#EFE7DD]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#4E6E5B] text-white text-xs font-medium hover:bg-[#3E5849]"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {medications.length === 0 ? (
            <p className="text-xs text-[#6B5F56] py-6 text-center">
              Track daily supplements, pain relief, prescriptions, or birth control pills so they appear on your Today checklist and doctor report.
            </p>
          ) : (
            <div className="divide-y divide-[#F3ECE3]">
              {medications.map((med) => (
                <div key={med.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div>
                    <p className={`text-sm font-medium ${med.active ? 'text-[#2B2420]' : 'text-[#6B5F56] line-through'}`}>
                      {med.name} {med.dosage ? <span className="font-normal text-[#6B5F56]">· {med.dosage}</span> : null}
                    </p>
                    <p className="text-xs text-[#6B5F56] mt-0.5 capitalize">
                      {med.category} · {med.frequency}
                      {med.reminderTime ? <span className="font-mono-nums"> · {med.reminderTime}</span> : null}
                    </p>
                    {med.notes && <p className="text-xs text-[#6B5F56] mt-1">{med.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={med.active}
                      onClick={() => onSaveMedication({ ...med, active: !med.active }, true)}
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                        med.active ? 'bg-[#4E6E5B]' : 'bg-[#D6CBC0]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          med.active ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMedication(med.id)}
                      aria-label={`Delete ${med.name}`}
                      className="p-1.5 rounded-lg text-[#6B5F56] hover:text-[#964555] hover:bg-[#F9EBEF]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Phase-by-Phase Care Library */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EFE7DD]">
          <div>
            <h2 className="font-display text-2xl text-[#2B2420]">Phase care library</h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Practical nutrition, movement, and rest guidance matched to each cycle phase.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-[#F3ECE3] rounded-lg overflow-x-auto no-scrollbar self-start">
            {(['menstrual', 'follicular', 'ovulatory', 'luteal'] as CyclePhase[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCareTab(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap min-h-[36px] ${
                  careTab === p ? 'bg-white text-[#2B2420] shadow-xs' : 'text-[#6B5F56]'
                }`}
              >
                {PHASE_META[p].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <p className="text-xs font-medium" style={{ color: selectedMeta.color }}>
              {selectedMeta.label} phase{careTab === currentPhase ? ' · Your current phase' : ''}
            </p>
            <h3 className="font-display text-2xl text-[#2B2420] mt-0.5">{selectedGuide.title}</h3>
            <p className="text-sm text-[#6B5F56] mt-1">{selectedMeta.summary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            <div>
              <h4 className="text-xs font-semibold text-[#2B2420] mb-2">Nutrition &amp; hydration</h4>
              <ul className="space-y-2 text-xs text-[#6B5F56] leading-relaxed">
                {selectedGuide.nutrition.map((n, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-1 h-1 rounded-full bg-[#4E6E5B] mt-2 shrink-0" />
                    <span>{n}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#2B2420] mb-2">Movement</h4>
              <ul className="space-y-2 text-xs text-[#6B5F56] leading-relaxed">
                {selectedGuide.movement.map((m, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-1 h-1 rounded-full bg-[#B85D6E] mt-2 shrink-0" />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#2B2420] mb-2">Rest &amp; nervous system</h4>
              <ul className="space-y-2 text-xs text-[#6B5F56] leading-relaxed">
                {selectedGuide.restAndMind.map((r, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-1 h-1 rounded-full bg-[#A8743E] mt-2 shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
