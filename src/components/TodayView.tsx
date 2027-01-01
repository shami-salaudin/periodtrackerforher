import { useState } from 'react';
import { addDays, format, parseISO, subDays } from 'date-fns';
import { ArrowRight, BookOpen, CalendarPlus, Check, Droplets, Flame, Heart, Moon, Plus, Sparkles, Thermometer } from 'lucide-react';
import { CycleSnapshot, formatTemp, formatWater } from '../lib/analytics';
import { APP_OWNER_NAME, APP_PARTNER_NAME } from '../lib/appConfig';
import { getContextualTips, PHASE_CARE_GUIDES } from '../lib/careContent';
import { downloadForecastIcs } from '../lib/exports';
import { AppLang, STRINGS } from '../lib/i18n';
import { CARE_SIGNAL_OPTIONS, CareSignal, CountdownItem } from '../lib/memoryService';
import { PHASE_WELLNESS_PLANS } from '../lib/wellnessGuide';
import { DailyLog, MedicationItem, PHASE_META, ReminderItem, UserProfile } from '../types/health';
import { ComfortCard } from './ComfortCard';
import { CycleRing } from './CycleRing';
import { PartnerCareView } from './PartnerCareView';

interface TodayViewProps {
  profile: UserProfile;
  snapshot: CycleSnapshot;
  lang: AppLang;
  isOwner: boolean;
  uid: string;
  careSignals: CareSignal[];
  countdowns: CountdownItem[];
  dailyLogs: Record<string, DailyLog>;
  medications: MedicationItem[];
  reminders: ReminderItem[];
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onOpenMonthlyCheckup: () => void;
  onOpenLog: (dateKey: string) => void;
  onOpenReliefMode: () => void;
  onSendCareSignal: (key: string, label: string) => Promise<void>;
  onAckCareSignal: (signalId: string) => Promise<void>;
  onSendPulse: () => Promise<void>;
  onSendQuickNote: (text: string) => Promise<void>;
  onStartCall: (type: 'video' | 'audio') => void;
  onToggleMedTaken: (dateKey: string, medId: string) => Promise<void>;
  onSaveComfort: (fields: Pick<UserProfile, 'partnerName' | 'comfortDrink' | 'comfortSnack' | 'comfortItem' | 'comfortNote'>) => Promise<void>;
  onOpenIntake: () => void;
  onNavigateTab: (tab: 'calendar' | 'analytics' | 'report' | 'reminders' | 'guide' | 'chat' | 'memories') => void;
}

export function TodayView({
  profile,
  snapshot,
  lang,
  isOwner,
  uid,
  careSignals,
  countdowns,
  dailyLogs,
  medications,
  reminders,
  selectedDateKey,
  onSelectDate,
  onOpenMonthlyCheckup,
  onOpenLog,
  onOpenReliefMode,
  onSendCareSignal,
  onAckCareSignal,
  onSendPulse,
  onSendQuickNote,
  onStartCall,
  onToggleMedTaken,
  onSaveComfort,
  onOpenIntake,
  onNavigateTab,
}: TodayViewProps) {
  const t = STRINGS[lang];
  const [careImgFailed, setCareImgFailed] = useState(false);
  const [showTrackerAsPartner, setShowTrackerAsPartner] = useState(false);

  const selectedLog = dailyLogs[selectedDateKey];
  const todayKey = snapshot.todayKey;
  const phaseMeta = PHASE_META[snapshot.phase];
  const careGuide = PHASE_CARE_GUIDES[snapshot.phase];
  const wellnessPlan = PHASE_WELLNESS_PLANS[snapshot.phase];
  const pendingIncomingSignals = careSignals.filter((s) => !s.acknowledged && s.ownerId !== uid);

  const todayDate = parseISO(todayKey);
  const scrollerDays = Array.from({ length: 14 }, (_, i) => addDays(subDays(todayDate, 11), i));

  const tips = getContextualTips({
    phase: snapshot.phase,
    painLevel: selectedLog?.painLevel,
    stress: selectedLog?.stress,
    sleepHours: selectedLog?.sleepHours,
    waterMl: selectedLog?.waterMl,
    waterGoalMl: profile.dailyWaterGoalMl || 2200,
    symptoms: selectedLog?.symptoms,
  });

  const activeMeds = medications.filter((m) => m.active);
  const dueReminders = reminders.filter((r) => {
    if (!r.enabled) return false;
    if (r.trigger === 'daily') return true;
    if (r.trigger === 'phase') return r.targetPhase === 'any' || r.targetPhase === snapshot.phase;
    if (r.trigger === 'days-before-period') {
      return (
        snapshot.daysUntilNextPeriod !== null &&
        snapshot.daysUntilNextPeriod >= 0 &&
        snapshot.daysUntilNextPeriod <= (r.offsetDays ?? 3)
      );
    }
    return false;
  });

  const hasCycleAnchor = Boolean(snapshot.currentCycleStart);

  if (isOwner && !showTrackerAsPartner) {
    return (
      <PartnerCareView
        myName={profile.partnerName || APP_OWNER_NAME}
        partnerName={profile.displayName || APP_PARTNER_NAME}
        profile={profile}
        snapshot={snapshot}
        todayLog={dailyLogs[todayKey]}
        careSignals={careSignals}
        countdowns={countdowns}
        uid={uid}
        onAckCareSignal={onAckCareSignal}
        onSendSupportSignal={onSendCareSignal}
        onSendPulse={onSendPulse}
        onSendQuickNote={onSendQuickNote}
        onStartCall={onStartCall}
        onOpenMonthlyCheckup={onOpenMonthlyCheckup}
        onSwitchToHerView={() => setShowTrackerAsPartner(true)}
        onNavigateTab={onNavigateTab}
      />
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {isOwner && showTrackerAsPartner && (
        <div className="px-4 py-2.5 rounded-xl bg-[#EAF1EC] border border-[#C9D9CF] flex items-center justify-between gap-3">
          <p className="text-xs text-[#2F4A3A]">
            Viewing {profile.displayName || APP_PARTNER_NAME}&apos;s full tracking screen.
          </p>
          <button
            type="button"
            onClick={() => setShowTrackerAsPartner(false)}
            className="text-xs font-medium text-[#2F4A3A] underline underline-offset-4 whitespace-nowrap"
          >
            Back to Partner Care view
          </button>
        </div>
      )}
      {/* Greeting + Primary Monthly Check-Up CTA */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#6B5F56] font-mono-nums">
              {format(parseISO(todayKey), 'EEEE, MMMM d, yyyy')} · <span className="font-tamil">{phaseMeta.tamilLabel}</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] leading-tight mt-1">
              {t.hello}, {profile.displayName || APP_PARTNER_NAME}
            </h1>
            <p className="text-xs text-[#964555] mt-1 inline-flex items-center gap-1.5 font-display italic">
              <Heart className="w-3 h-3 fill-[#B85D6E] text-[#B85D6E]" />
              {t.loveTagline} · <span className="font-tamil not-italic">அன்புடன்</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={onOpenMonthlyCheckup}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>{t.monthlyCheckup}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLog(selectedDateKey)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#DCD2C7] text-[#2B2420] text-sm font-medium hover:bg-[#F3ECE3] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{selectedLog ? t.editDay : t.optionalDailyLog}</span>
            </button>
            <button
              type="button"
              onClick={onOpenReliefMode}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F2ECF1] border border-[#D9CBD8] text-[#6E506B] text-sm font-medium hover:bg-[#E8DDE7] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Flame className="w-4 h-4" />
              <span>{t.reliefMode}</span>
            </button>
          </div>
        </div>

        {/* Phase-aware love note */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-[#F9EBEF]/75 border border-[#E9CFD6]">
          <div className="flex items-start gap-2.5">
            <Heart className="w-4 h-4 fill-[#B85D6E] text-[#B85D6E] mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <p className="font-display italic text-sm text-[#6B2F3B] leading-relaxed">
                {snapshot.phase === 'menstrual'
                  ? `“Rest softly today, ${profile.displayName || APP_PARTNER_NAME}. Let me bring the warm tea, your favorite snack, and take everything slow with you.”`
                  : snapshot.phase === 'follicular'
                  ? `“Your bright energy is rising again, ${profile.displayName || APP_PARTNER_NAME} — I’m always cheering for everything you dream up this week.”`
                  : snapshot.phase === 'ovulatory'
                  ? `“You’re glowing inside and out today, ${profile.displayName || APP_PARTNER_NAME}. Hope you feel as loved and cherished as you truly are.”`
                  : `“Be extra gentle with yourself these days, ${profile.displayName || APP_PARTNER_NAME}. No pressure, no rush — I’m always right here by your side.”`}
              </p>
              <p className="text-[11px] text-[#964555]">
                — {profile.partnerName || APP_OWNER_NAME}
                {hasCycleAnchor && snapshot.predictedNextPeriod ? (
                  <>
                    {' · '}Next check-up around{' '}
                    <span className="font-mono-nums font-medium">{format(parseISO(snapshot.predictedNextPeriod), 'MMM d')}</span>
                  </>
                ) : (
                  <> · Tap Monthly check-up anytime you&apos;re ready</>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('guide')}
            className="inline-flex items-center gap-1 text-xs text-[#964555] font-medium hover:underline underline-offset-4 whitespace-nowrap self-start sm:self-center shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            User guide
          </button>
        </div>

        {/* Hero Cycle Anchor + Phase Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-white border border-[#E8DFD5] rounded-2xl p-6 sm:p-7 flex flex-col justify-center">
            <CycleRing
              cycleDay={snapshot.cycleDay}
              avgCycleLength={snapshot.avgCycleLength}
              avgPeriodLength={snapshot.avgPeriodLength}
              phase={snapshot.phase}
              phaseDayLabel={snapshot.phaseDayLabel}
              hasData={hasCycleAnchor}
            />
            {!hasCycleAnchor && (
              <button
                type="button"
                onClick={onOpenIntake}
                className="mt-4 mx-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F9EBEF] text-[#964555] text-xs font-medium hover:bg-[#F3DCE3] min-h-[40px]"
              >
                Complete 6-step questionnaire
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E8DFD5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-[#6B5F56] mb-1.5">
                {phaseMeta.label} phase (<span className="font-tamil">{phaseMeta.tamilLabel}</span>) · {careGuide.title}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl text-[#2B2420] leading-snug mb-2">
                {careGuide.energyNote}
              </h2>
              <p className="text-sm text-[#6B5F56] leading-relaxed">{phaseMeta.summary}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[#EFE7DD]">
              <div>
                <p className="text-xs text-[#6B5F56] mb-1">Next period</p>
                <p className="font-mono-nums text-lg font-medium text-[#2B2420]">
                  {snapshot.predictedNextPeriod ? format(parseISO(snapshot.predictedNextPeriod), 'MMM d') : '—'}
                </p>
                <p className="text-[11px] text-[#6B5F56] font-mono-nums mt-0.5">
                  {snapshot.predictedWindowStart && snapshot.predictedWindowEnd
                    ? `${format(parseISO(snapshot.predictedWindowStart), 'MMM d')}–${format(parseISO(snapshot.predictedWindowEnd), 'd')}`
                    : 'Add start date'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B5F56] mb-1">Fertile window</p>
                <p className="font-mono-nums text-lg font-medium text-[#4E6E5B]">
                  {snapshot.fertileStart && snapshot.fertileEnd
                    ? `${format(parseISO(snapshot.fertileStart), 'MMM d')}–${format(parseISO(snapshot.fertileEnd), 'd')}`
                    : '—'}
                </p>
                <p className="text-[11px] text-[#6B5F56] mt-0.5">
                  {snapshot.isFertileToday ? 'Active now' : 'Estimated'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B5F56] mb-1">Cycle avg</p>
                <p className="font-mono-nums text-lg font-medium text-[#2B2420]">{snapshot.avgCycleLength} d</p>
                <p className="text-[11px] text-[#6B5F56] font-mono-nums mt-0.5">
                  {snapshot.stdDevCycleLength > 0 ? `±${snapshot.stdDevCycleLength}d var` : snapshot.regularityLabel}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B5F56] mb-1">Period avg</p>
                <p className="font-mono-nums text-lg font-medium text-[#2B2420]">{snapshot.avgPeriodLength} d</p>
                <p className="text-[11px] text-[#6B5F56] mt-0.5 capitalize">{profile.typicalFlow} flow</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium pt-1">
              <button
                type="button"
                onClick={() => onNavigateTab('calendar')}
                className="text-[#964555] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                Calendar <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('analytics')}
                className="text-[#4E6E5B] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                Analytics <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('report')}
                className="text-[#6B5F56] hover:text-[#2B2420] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                Doctor PDF <ArrowRight className="w-3 h-3" />
              </button>
              {snapshot.futureCycles.length > 0 && (
                <button
                  type="button"
                  onClick={() => downloadForecastIcs(snapshot, profile.displayName)}
                  className="text-[#6E506B] hover:underline underline-offset-4 inline-flex items-center gap-1"
                >
                  Save next 3 to phone calendar (.ics)
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Incoming Care Signal Alert (instant notification banner) */}
      {pendingIncomingSignals.length > 0 && (
        <section className="space-y-2.5">
          {pendingIncomingSignals.map((sig) => (
            <div
              key={sig.id}
              className="p-4 rounded-2xl bg-[#F9EBEF] border border-[#B85D6E]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <Heart className="w-4 h-4 fill-[#B85D6E] text-[#B85D6E] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[#964555]">
                    {sig.senderName} sent a care signal
                  </p>
                  <p className="text-sm text-[#2B2420] font-medium">{sig.label}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigateTab('chat')}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#E9CFD6] text-xs font-medium text-[#964555] min-h-[38px]"
                >
                  Open chat
                </button>
                <button
                  type="button"
                  onClick={() => void onAckCareSignal(sig.id)}
                  className="px-3.5 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] min-h-[38px]"
                >
                  I’m on it ♡
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Partner Care Autopilot Nudge */}
      {isOwner && (
        <section className="px-5 py-4 rounded-2xl bg-[#EAF1EC] border border-[#C9D9CF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold text-[#2F4A3A] uppercase tracking-wider">
              Partner care autopilot
            </p>
            <p className="text-sm text-[#2B2420] leading-relaxed">
              {snapshot.daysUntilNextPeriod !== null &&
              snapshot.daysUntilNextPeriod >= 0 &&
              snapshot.daysUntilNextPeriod <= 4
                ? `Heads up: ${profile.displayName || APP_PARTNER_NAME}’s next period may start in ~${snapshot.daysUntilNextPeriod === 0 ? 'today' : `${snapshot.daysUntilNextPeriod} days`}. ${wellnessPlan.partnerNudge}`
                : wellnessPlan.partnerNudge}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSendPulse()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#4E6E5B] text-white text-xs font-medium hover:bg-[#3E5A49] shrink-0 min-h-[40px]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Send love pulse
          </button>
        </section>
      )}

      {/* One-Tap Care Signals + Thinking of You Pulse */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg text-[#2B2420]">{t.careSignalsTitle}</h2>
          <button
            type="button"
            onClick={() => void onSendPulse()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F9EBEF] text-[#964555] text-xs font-medium hover:bg-[#F2DCE3]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.thinkingOfYou}
          </button>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {CARE_SIGNAL_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => void onSendCareSignal(opt.key, opt.label)}
              className="px-3.5 py-2 rounded-xl border border-[#E8DFD5] bg-[#FAF6F1]/70 text-xs font-medium text-[#2B2420] hover:bg-[#F9EBEF] hover:border-[#E9CFD6] hover:text-[#964555] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              {opt.short}
            </button>
          ))}
        </div>
      </section>

      {/* Partner Comfort Card */}
      <ComfortCard profile={profile} snapshot={snapshot} onSaveComfort={onSaveComfort} />

      {/* Cycle-Synced Daily Wellness (South Indian & Global Home-Friendly) */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs text-[#6B5F56]">
              {phaseMeta.label} · <span className="font-tamil">{wellnessPlan.tamilHeadline}</span>
            </p>
            <h2 className="font-display text-xl text-[#2B2420]">{t.wellnessTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onOpenReliefMode}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E506B] hover:underline underline-offset-4 self-start sm:self-auto"
          >
            <Flame className="w-3.5 h-3.5" />
            Open Relief Mode
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-1">
            <p className="font-semibold text-[#964555]">{t.nourish}</p>
            <p className="text-[#2B2420] leading-relaxed">{wellnessPlan.foods}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-1">
            <p className="font-semibold text-[#4E6E5B]">{t.move}</p>
            <p className="text-[#2B2420] leading-relaxed">{wellnessPlan.movement}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-1">
            <p className="font-semibold text-[#6E506B]">{t.sleep}</p>
            <p className="text-[#2B2420] leading-relaxed">{wellnessPlan.sleep}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-1">
            <p className="font-semibold text-[#A8743E]">{t.skin}</p>
            <p className="text-[#2B2420] leading-relaxed">{wellnessPlan.skin}</p>
          </div>
        </div>
      </section>

      {/* Horizontal 14-day quick scroller + Selected Day Entry (optional daily detail) */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">
              Recent days <span className="text-sm font-sans font-normal text-[#6B5F56]">(optional daily detail)</span>
            </h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              {selectedLog
                ? `Flow: ${selectedLog.flow} · Pain: ${selectedLog.painLevel}/10 · Energy: ${selectedLog.energy}/5`
                : 'Click any date to add optional daily symptoms, BBT, or notes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenLog(selectedDateKey)}
            className="text-sm font-medium text-[#964555] hover:underline underline-offset-4 whitespace-nowrap self-start sm:self-auto"
          >
            {selectedLog ? 'Update day' : 'Log this day'}
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {scrollerDays.map((d) => {
            const key = format(d, 'yyyy-MM-dd');
            const log = dailyLogs[key];
            const isSelected = key === selectedDateKey;
            const hasFlow = log && log.flow !== 'none';
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectDate(key)}
                className={`flex flex-col items-center justify-center min-w-[46px] min-h-[60px] px-2 py-1.5 rounded-xl border transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-[#2B2420] border-[#2B2420] text-white'
                    : hasFlow
                    ? 'bg-[#F9EBEF] border-[#E9CFD6] text-[#964555]'
                    : 'bg-[#FAF6F1]/50 border-[#E8DFD5] text-[#2B2420] hover:bg-[#F3ECE3]'
                }`}
              >
                <span className={`text-[10px] font-medium ${isSelected ? 'text-white/75' : 'text-[#6B5F56]'}`}>
                  {format(d, 'EEE')}
                </span>
                <span className="font-mono-nums text-sm font-semibold mt-0.5">{format(d, 'd')}</span>
                <span className="h-1.5 mt-0.5 flex items-center">
                  {log && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : hasFlow ? 'bg-[#B85D6E]' : 'bg-[#4E6E5B]'}`} />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {selectedLog && (
          <div className="pt-4 border-t border-[#EFE7DD] grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="flex items-start gap-2">
              <Moon className="w-4 h-4 text-[#6E506B] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#6B5F56]">Sleep</p>
                <p className="font-mono-nums text-sm font-medium text-[#2B2420]">
                  {selectedLog.sleepHours ? `${selectedLog.sleepHours} hrs` : '—'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Droplets className="w-4 h-4 text-[#4E6E5B] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#6B5F56]">Hydration</p>
                <p className="font-mono-nums text-sm font-medium text-[#2B2420]">
                  {selectedLog.waterMl ? formatWater(selectedLog.waterMl, profile.preferredWaterUnit) : '—'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Thermometer className="w-4 h-4 text-[#B85D6E] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#6B5F56]">BBT</p>
                <p className="font-mono-nums text-sm font-medium text-[#2B2420]">
                  {selectedLog.bbtC ? `${formatTemp(selectedLog.bbtC, profile.preferredTempUnit)}°${profile.preferredTempUnit}` : '—'}
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs text-[#6B5F56]">Symptoms</p>
              <p className="text-xs text-[#2B2420] mt-0.5 truncate">
                {selectedLog.symptoms?.length ? selectedLog.symptoms.join(', ') : 'None logged'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Care Guidance + Daily Checklist */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E8DFD5] rounded-2xl overflow-hidden flex flex-col">
          <div className="h-44 sm:h-48 relative bg-[#EFE7DD] overflow-hidden">
            {!careImgFailed ? (
              <img
                src="/src/assets/images/phase_care_editorial_1798819809509.jpg"
                alt="Minimalist linen journal, glass of water, dried sage sprig, and pale rose dish"
                referrerPolicy="no-referrer"
                onError={() => setCareImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#EAF1EC] via-[#FAF6F1] to-[#F9EBEF]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#2B2420]/70 via-[#2B2420]/20 to-transparent flex items-end p-6">
              <div>
                <p className="text-xs text-white/85 font-medium">
                  {phaseMeta.label} (<span className="font-tamil">{phaseMeta.tamilLabel}</span>)
                </p>
                <h3 className="font-display text-2xl text-white">{careGuide.title}</h3>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4 flex-1">
            <ul className="space-y-1.5 text-sm text-[#2B2420] leading-relaxed">
              {tips.map((t, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#4E6E5B] shrink-0" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#EFE7DD]">
              <div>
                <p className="text-xs font-semibold text-[#2B2420] mb-1">Nourish</p>
                <p className="text-xs text-[#6B5F56] leading-relaxed">{careGuide.nutrition[0]}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2B2420] mb-1">Move</p>
                <p className="text-xs text-[#6B5F56] leading-relaxed">{careGuide.movement[0]}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2B2420] mb-1">Rest</p>
                <p className="text-xs text-[#6B5F56] leading-relaxed">{careGuide.restAndMind[0]}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-[#2B2420]">Checklist &amp; reminders</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('reminders')}
              className="text-xs font-medium text-[#6B5F56] hover:text-[#2B2420]"
            >
              Manage
            </button>
          </div>

          {activeMeds.length > 0 && (
            <div className="space-y-2">
              {activeMeds.map((med) => {
                const taken = (selectedLog?.medicationsTaken || []).includes(med.id);
                return (
                  <button
                    key={med.id}
                    type="button"
                    onClick={() => onToggleMedTaken(selectedDateKey, med.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors min-h-[46px] ${
                      taken ? 'bg-[#EAF1EC] border-[#C9D9CF]' : 'bg-[#FAF6F1]/50 border-[#E8DFD5]'
                    }`}
                  >
                    <div>
                      <p className={`text-sm font-medium ${taken ? 'line-through text-[#4E6E5B]' : 'text-[#2B2420]'}`}>
                        {med.name}
                      </p>
                      <p className="text-[11px] text-[#6B5F56]">
                        {[med.dosage, med.reminderTime].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${taken ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white' : 'border-[#CFC5BA]'}`}>
                      {taken && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5 pt-2 border-t border-[#EFE7DD]">
            {dueReminders.length === 0 ? (
              <p className="text-xs text-[#6B5F56]">No phase-matched reminders today.</p>
            ) : (
              dueReminders.map((rem) => (
                <div key={rem.id} className="flex items-start justify-between gap-3 py-2 border-b border-[#F3ECE3] last:border-b-0">
                  <div>
                    <p className="text-sm text-[#2B2420]">{rem.title}</p>
                    {rem.notes && <p className="text-xs text-[#6B5F56]">{rem.notes}</p>}
                  </div>
                  <span className="font-mono-nums text-xs text-[#6B5F56] shrink-0">{rem.timeOfDay}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
