import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Battery, Check, ChevronDown, HeartHandshake, ShieldAlert, Sparkles } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BATTERY_META,
  BatteryLevel,
  CARE_NEED_OPTIONS,
  DEFAULT_FLARE_PLAN,
  DEFAULT_SUPPORT_PROTOCOL,
  encodeSupportProtocolBody,
  parseMemoryCategory,
  SUPPORT_PROTOCOL_TITLE,
  SupportProtocolData,
} from '../lib/coupleFeatures';
import { addMemory, MemoryItem, updateMemoryFields } from '../lib/memoryService';

interface SupportProtocolCardProps {
  spaceId: string;
  user: User;
  herName: string;
  partnerName: string;
  todayKey: string;
  memories: MemoryItem[];
  onNotifyPartnerSos?: () => Promise<void>;
}

const BATTERY_LEVELS: BatteryLevel[] = ['full', 'steady', 'low', 'sos'];

export function SupportProtocolCard({
  spaceId,
  user,
  herName,
  partnerName,
  todayKey,
  memories,
  onNotifyPartnerSos,
}: SupportProtocolCardProps) {
  const existingRecord = useMemo(() => {
    for (const m of memories) {
      const cat = parseMemoryCategory(m);
      if (cat.type === 'support-protocol') {
        return { memory: cat.memory, protocol: cat.protocol };
      }
    }
    return null;
  }, [memories]);

  const savedProtocol = existingRecord?.protocol ?? DEFAULT_SUPPORT_PROTOCOL;

  const [battery, setBattery] = useState<BatteryLevel>(savedProtocol.battery);
  const [careNeeds, setCareNeeds] = useState<string[]>(savedProtocol.careNeeds);
  const [skipToday, setSkipToday] = useState<string>(savedProtocol.skipToday);
  const [flareSteps, setFlareSteps] = useState<string[]>(
    savedProtocol.flarePlan.length > 0 ? savedProtocol.flarePlan : DEFAULT_FLARE_PLAN,
  );
  const [showPlaybookEditor, setShowPlaybookEditor] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [sosNotified, setSosNotified] = useState(false);

  // Sync from Firestore when record changes remotely
  useEffect(() => {
    setBattery(savedProtocol.battery);
    setCareNeeds(savedProtocol.careNeeds);
    setSkipToday(savedProtocol.skipToday);
    setFlareSteps(
      savedProtocol.flarePlan.length > 0 ? savedProtocol.flarePlan : DEFAULT_FLARE_PLAN,
    );
  }, [
    savedProtocol.battery,
    savedProtocol.skipToday,
    savedProtocol.updatedDate,
    savedProtocol.careNeeds.join('|'),
    savedProtocol.flarePlan.join('|'),
  ]);

  const persistProtocol = async (next: SupportProtocolData, statusMsg: string) => {
    setSaving(true);
    setSavedNotice('');
    try {
      const body = encodeSupportProtocolBody(next);
      if (existingRecord?.memory) {
        await updateMemoryFields(spaceId, existingRecord.memory.id, {
          body,
          memoryDate: todayKey,
        });
      } else {
        await addMemory(spaceId, user, herName, {
          kind: 'note',
          title: SUPPORT_PROTOCOL_TITLE,
          body,
          memoryDate: todayKey,
        });
      }
      setSavedNotice(statusMsg);
      window.setTimeout(() => setSavedNotice(''), 2600);
    } finally {
      setSaving(false);
    }
  };

  const handleSelectBattery = async (lvl: BatteryLevel) => {
    setBattery(lvl);
    setSosNotified(false);
    await persistProtocol(
      {
        battery: lvl,
        careNeeds,
        skipToday,
        flarePlan: flareSteps,
        updatedDate: todayKey,
      },
      `Updated to ${BATTERY_META[lvl].label} · synced for ${partnerName}`,
    );
  };

  const handleToggleNeed = async (need: string) => {
    const exists = careNeeds.includes(need);
    const nextNeeds = exists
      ? careNeeds.filter((n) => n !== need)
      : [...careNeeds, need].slice(0, 6);
    setCareNeeds(nextNeeds);
    await persistProtocol(
      {
        battery,
        careNeeds: nextNeeds,
        skipToday,
        flarePlan: flareSteps,
        updatedDate: todayKey,
      },
      `Saved care preference for ${partnerName}`,
    );
  };

  const handleSaveTextAndPlaybook = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedSteps = flareSteps.map((s) => s.trim()).filter(Boolean).slice(0, 4);
    const nextSteps = cleanedSteps.length > 0 ? cleanedSteps : DEFAULT_FLARE_PLAN;
    setFlareSteps(nextSteps);
    await persistProtocol(
      {
        battery,
        careNeeds,
        skipToday: skipToday.trim(),
        flarePlan: nextSteps,
        updatedDate: todayKey,
      },
      `Boundary & Flare-Up Playbook synced to ${partnerName} ♡`,
    );
  };

  const handleTriggerSosAlert = async () => {
    if (!onNotifyPartnerSos || sosNotified) return;
    await onNotifyPartnerSos();
    setSosNotified(true);
  };

  const activeMeta = BATTERY_META[battery];

  return (
    <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#6E506B] inline-flex items-center gap-1.5">
            <HeartHandshake className="w-3.5 h-3.5" />
            Privacy-safe live capacity · shared with {partnerName}
          </p>
          <h2 className="font-display text-xl sm:text-2xl text-[#2B2420] mt-0.5">
            Today&apos;s Support Battery &amp; Boundaries
          </h2>
          <p className="text-xs text-[#6B5F56] mt-0.5">
            Tell {partnerName} your bandwidth and clear care boundaries in one tap — without sharing clinical notes.
          </p>
        </div>
        {savedNotice && (
          <span className="text-[11px] font-medium text-[#2F4A3A] bg-[#EAF1EC] border border-[#C9D9CF] rounded-lg px-2.5 py-1.5 self-start whitespace-nowrap">
            {savedNotice}
          </span>
        )}
      </div>

      {/* 4-Level Battery Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#2B2420] inline-flex items-center gap-1.5">
            <Battery className="w-3.5 h-3.5 text-[#4E6E5B]" />
            Social &amp; sensory battery right now
          </span>
          {savedProtocol.updatedDate && (
            <span className="text-[11px] font-mono-nums text-[#6B5F56]">
              Synced {savedProtocol.updatedDate === todayKey ? 'today' : savedProtocol.updatedDate}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {BATTERY_LEVELS.map((lvl) => {
            const meta = BATTERY_META[lvl];
            const active = battery === lvl;
            return (
              <button
                key={lvl}
                type="button"
                disabled={saving}
                onClick={() => void handleSelectBattery(lvl)}
                className={`px-3 py-2.5 rounded-xl border text-left transition-colors min-h-[44px] ${
                  active
                    ? meta.toneClass + ' font-semibold'
                    : 'bg-[#FAF6F1]/70 border-[#E8DFD5] text-[#2B2420] hover:bg-[#F3ECE3]'
                }`}
              >
                <span className="block text-xs whitespace-nowrap">{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#6B5F56] leading-relaxed">
          What {partnerName} sees: <span className="text-[#2B2420]">{activeMeta.partnerSummary}</span>
        </p>
      </div>

      {/* Flare-Up SOS Live Alert Strip */}
      {battery === 'sos' && (
        <div className="p-4 rounded-xl bg-[#F9EBEF] border border-[#B85D6E]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[#964555] mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#6B2F3B]">
                Flare-Up SOS mode is visible to {partnerName}
              </p>
              <p className="text-xs text-[#6B2F3B]/90">
                Your 3-step Flare-Up Playbook is pinned to the top of {partnerName}&apos;s screen.
              </p>
            </div>
          </div>
          {onNotifyPartnerSos && (
            <button
              type="button"
              disabled={sosNotified}
              onClick={() => void handleTriggerSosAlert()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-65 min-h-[40px] whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {sosNotified ? `SOS alert sent to ${partnerName} ♡` : `Notify ${partnerName} SOS now`}
            </button>
          )}
        </div>
      )}

      {/* How to Show Up Today Toggles */}
      <div className="space-y-2 pt-2 border-t border-[#EFE7DD]">
        <p className="text-xs font-medium text-[#2B2420]">How to show up for me today</p>
        <div className="flex flex-wrap gap-2">
          {CARE_NEED_OPTIONS.map((opt) => {
            const active = careNeeds.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                disabled={saving}
                onClick={() => void handleToggleNeed(opt)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors min-h-[38px] ${
                  active
                    ? 'bg-[#2B2420] border-[#2B2420] text-white'
                    : 'bg-[#FAF6F1]/70 border-[#E8DFD5] text-[#2B2420] hover:bg-[#F3ECE3]'
                }`}
              >
                {active && <Check className="w-3 h-3 shrink-0" />}
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Boundary + Collapsible 3-Step Flare Playbook */}
      <form onSubmit={(e) => void handleSaveTextAndPlaybook(e)} className="space-y-3 pt-2 border-t border-[#EFE7DD]">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            maxLength={140}
            value={skipToday}
            onChange={(e) => setSkipToday(e.target.value)}
            placeholder="Quiet boundary today (e.g., No surprise calls or heavy chores tonight)"
            className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-[#DCD2C7] text-xs bg-[#FAF6F1]/60 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[40px]"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#4E6E5B] text-white text-xs font-medium hover:bg-[#3E5A49] disabled:opacity-55 min-h-[40px] whitespace-nowrap shrink-0"
          >
            {saving ? 'Saving...' : 'Save & sync'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowPlaybookEditor((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E506B] hover:underline underline-offset-4"
        >
          <span>Customize my 3-step Flare-Up SOS Playbook</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${showPlaybookEditor ? 'rotate-180' : ''}`}
          />
        </button>

        {showPlaybookEditor && (
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] space-y-2.5">
            <p className="text-[11px] text-[#6B5F56] leading-relaxed">
              Write the exact steps {partnerName} can follow automatically whenever you tap <strong>Flare SOS</strong> — zero explaining needed in the moment.
            </p>
            {[0, 1, 2].map((idx) => (
              <input
                key={idx}
                type="text"
                maxLength={120}
                value={flareSteps[idx] ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setFlareSteps((prev) => {
                    const copy = [...prev];
                    copy[idx] = val;
                    return copy;
                  });
                }}
                placeholder={`Step ${idx + 1}...`}
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] text-xs bg-white focus:border-[#B85D6E] focus:outline-none min-h-[38px]"
              />
            ))}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-55 min-h-[38px]"
              >
                {saving ? 'Saving...' : 'Save Flare-Up Playbook'}
              </button>
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
