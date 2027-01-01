import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { Bell, CalendarPlus, Download, Edit3, Globe, Lock, LogOut, PhoneCall, ShieldCheck, Trash2, Upload, Users, Volume2, VolumeX } from 'lucide-react';
import { CycleSnapshot } from '../lib/analytics';
import { hasTurnRelayConfigured } from '../lib/chatService';
import { downloadCyclesCsv, downloadDailyLogsCsv, downloadForecastIcs, downloadJsonBackup } from '../lib/exports';
import { AppLang } from '../lib/i18n';
import { ThuliStore } from '../lib/localStore';
import {
  getNotificationPref,
  isNotificationSupported,
  requestNotificationPermission,
  sendLocalNotification,
  setNotificationPref,
} from '../lib/notifications';
import { getSoundEnabled, playTestAlert, setSoundEnabled } from '../lib/soundEffects';
import { SpaceDoc } from '../lib/spaceService';
import { CycleRecord, DailyLog, MedicationItem, ReminderItem, UserProfile } from '../types/health';
import { clearPinLock, getPinAutoLock, hasPinLock, savePinLock, setPinAutoLock } from './PinLockScreen';
import { PWAInstallButton } from './PWAInstallButton';

const CARE_FOCUS_MODES = [
  'General Wellness',
  'PCOS Support',
  'Endo / Pain Relief',
  'BBT & Fertility Awareness',
  'Trying to Conceive',
] as const;

interface ProfileViewProps {
  profile: UserProfile;
  snapshot: CycleSnapshot;
  space: SpaceDoc;
  userEmail: string;
  isOwner: boolean;
  lang: AppLang;
  onChangeLang: (lang: AppLang) => void;
  cycles: CycleRecord[];
  dailyLogs: Record<string, DailyLog>;
  medications: MedicationItem[];
  reminders: ReminderItem[];
  onEditQuestionnaire: () => void;
  onUpdateUnits: (tempUnit: 'C' | 'F', waterUnit: 'L' | 'oz') => Promise<void>;
  onUpdateGoals: (goals: string[]) => Promise<void>;
  onSavePartnerEmail: (email: string) => Promise<void>;
  onImportBackup: (data: Partial<ThuliStore>) => Promise<void>;
  onResetAll: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  profile,
  snapshot,
  space,
  userEmail,
  isOwner,
  lang,
  onChangeLang,
  cycles,
  dailyLogs,
  medications,
  reminders,
  onEditQuestionnaire,
  onUpdateUnits,
  onUpdateGoals,
  onSavePartnerEmail,
  onImportBackup,
  onResetAll,
  onSignOut,
}: ProfileViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [partnerDraft, setPartnerDraft] = useState(space.partnerEmail || '');
  const [partnerSaving, setPartnerSaving] = useState(false);
  const [partnerMsg, setPartnerMsg] = useState('');

  // Device PIN Lock & Notification preferences
  const [pinEnabled, setPinEnabled] = useState(() => hasPinLock());
  const [pinDraft, setPinDraft] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [autoLock, setAutoLock] = useState(() => getPinAutoLock());
  const [notifEnabled, setNotifEnabled] = useState(() => getNotificationPref());
  const [soundOn, setSoundOn] = useState(() => getSoundEnabled());
  const [notifMsg, setNotifMsg] = useState('');

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    setPinMsg('');
    if (!/^\d{4}$/.test(pinDraft)) {
      setPinMsg('Enter exactly 4 digits.');
      return;
    }
    await savePinLock(pinDraft);
    setPinEnabled(true);
    setPinDraft('');
    setPinMsg('4-digit passcode saved on this device.');
  };

  const handleToggleNotifications = async () => {
    setNotifMsg('');
    if (!isNotificationSupported()) {
      setNotifMsg('Notifications are not supported in this browser.');
      return;
    }
    if (notifEnabled) {
      setNotificationPref(false);
      setNotifEnabled(false);
      setNotifMsg('Alerts paused on this device.');
      return;
    }
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      setNotifEnabled(true);
      setNotifMsg('Alerts enabled for calls, messages, and care signals.');
    } else {
      setNotifMsg('Permission blocked. Allow notifications in your browser settings.');
    }
  };

  const handleExportJson = () => {
    downloadJsonBackup({ profile, cycles, dailyLogs, medications, reminders });
  };

  const handlePartnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPartnerMsg('');
    const trimmed = partnerDraft.trim().toLowerCase();
    if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setPartnerMsg('Please enter a valid email address.');
      return;
    }
    if (trimmed && trimmed === space.ownerEmail) {
      setPartnerMsg('That email is already the owner account.');
      return;
    }
    setPartnerSaving(true);
    try {
      await onSavePartnerEmail(trimmed);
      setPartnerMsg(trimmed ? 'Partner email saved.' : 'Partner access removed.');
    } finally {
      setPartnerSaving(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ThuliStore>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setImportError('That file does not look like a valid Thuli JSON backup.');
        return;
      }
      const hasValidSection =
        parsed.profile !== undefined ||
        Array.isArray(parsed.cycles) ||
        (parsed.dailyLogs !== undefined && typeof parsed.dailyLogs === 'object') ||
        Array.isArray(parsed.medications) ||
        Array.isArray(parsed.reminders);
      if (!hasValidSection) {
        setImportError('No Thuli health records were found inside that backup file.');
        return;
      }
      await onImportBackup(parsed);
    } catch {
      setImportError('Could not read that file. Please choose a valid .json backup.');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B5F56]">Intake questionnaire, private access &amp; units</p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] mt-1">
            Profile &amp; baseline
          </h1>
        </div>
        <button
          type="button"
          onClick={onEditQuestionnaire}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] min-h-[44px] self-start sm:self-auto"
        >
          <Edit3 className="w-4 h-4" />
          Edit 6-step questionnaire
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Intake Baseline Summary */}
        <section className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-6">
            <h2 className="font-display text-xl text-[#2B2420]">Your health questionnaire summary</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
              <div className="border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Name</p>
                <p className="font-medium text-[#2B2420] mt-0.5">{profile.displayName || 'Not set yet'}</p>
              </div>
              <div className="border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Typical cycle / period</p>
                <p className="font-mono-nums font-medium text-[#2B2420] mt-0.5">
                  {profile.typicalCycleLength}d cycle · {profile.typicalPeriodLength}d bleed
                </p>
              </div>
              <div className="border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Regularity &amp; flow</p>
                <p className="font-medium text-[#2B2420] mt-0.5 capitalize">
                  {profile.cycleRegularity.replace('-', ' ')} · {profile.typicalFlow} flow
                </p>
              </div>
              <div className="border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Pain baseline &amp; PMS lead</p>
                <p className="font-mono-nums font-medium text-[#2B2420] mt-0.5">
                  {profile.baselinePainLevel ?? 0}/10 · PMS {profile.pmsLeadDays ?? 5}d prior
                </p>
              </div>
              <div className="border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Contraception</p>
                <p className="font-medium text-[#2B2420] mt-0.5">{profile.contraceptionMethod || 'None'}</p>
              </div>
              <div className="border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Medical conditions</p>
                <p className="font-medium text-[#2B2420] mt-0.5">
                  {profile.medicalConditions?.length ? profile.medicalConditions.join(', ') : 'None reported'}
                </p>
              </div>
              <div className="border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Sleep &amp; hydration targets</p>
                <p className="font-mono-nums font-medium text-[#2B2420] mt-0.5">
                  {profile.baselineSleepHours ?? 7.5}h sleep · {((profile.dailyWaterGoalMl ?? 2200) / 1000).toFixed(1)} L water
                </p>
              </div>
              <div className="border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Ovulation signs tracked</p>
                <p className="font-medium text-[#2B2420] mt-0.5">
                  {profile.ovulationTrackingEnabled ? 'Enabled' : 'Hidden'}
                  {profile.usualOvulationSigns?.length ? ` · ${profile.usualOvulationSigns.length} noted` : ''}
                </p>
              </div>
              <div className="sm:col-span-2 border-b border-[#F3ECE3] pb-3 space-y-2">
                <p className="text-xs text-[#6B5F56]">Care focus modes (tailors insights &amp; clinical report)</p>
                <div className="flex flex-wrap gap-2">
                  {CARE_FOCUS_MODES.map((mode) => {
                    const active = (profile.trackingGoals || []).includes(mode);
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          const current = profile.trackingGoals || [];
                          const next = active
                            ? current.filter((g) => g !== mode)
                            : [...current, mode].slice(0, 10);
                          void onUpdateGoals(next);
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] transition-colors ${
                          active
                            ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                            : 'bg-[#FAF6F1]/60 border-[#E8DFD5] text-[#6B5F56] hover:text-[#2B2420]'
                        }`}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>
                {profile.trackingGoals?.length ? (
                  <p className="text-xs text-[#2B2420]">
                    Active: {profile.trackingGoals.join(' · ')}
                  </p>
                ) : null}
              </div>
              <div className="sm:col-span-2 border-b border-[#F3ECE3] pb-3">
                <p className="text-xs text-[#6B5F56]">Skin, cravings &amp; digestion baseline</p>
                <p className="text-xs text-[#2B2420] mt-1 leading-relaxed">
                  {[profile.baselineSkinPatterns, profile.baselineCravings, profile.baselineDigestion]
                    .filter(Boolean)
                    .join(' — ') || 'Add notes anytime via the questionnaire.'}
                </p>
              </div>
            </div>
          </div>

          {/* 2-Person Private Access Card */}
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-2.5">
              <Users className="w-4 h-4 text-[#B85D6E] mt-1 shrink-0" />
              <div>
                <h2 className="font-display text-xl text-[#2B2420] leading-tight">
                  Private access (2 people only)
                </h2>
                <p className="text-xs text-[#6B5F56] mt-1 leading-relaxed">
                  Only the two verified emails below can open or edit this shared Thuli space. Everyone else is blocked automatically.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD]">
                <p className="text-[11px] text-[#6B5F56]">Account 1 · Owner</p>
                <p className="font-medium text-[#2B2420] mt-0.5 break-all">{space.ownerEmail}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD]">
                <p className="text-[11px] text-[#6B5F56]">Account 2 · Partner</p>
                <p className="font-medium text-[#2B2420] mt-0.5 break-all">
                  {space.partnerEmail || 'Not added yet'}
                </p>
              </div>
            </div>

            {isOwner ? (
              <form onSubmit={handlePartnerSubmit} className="space-y-2.5 pt-1">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420]">
                    Partner&apos;s email (Google or verified email account)
                  </span>
                  <div className="mt-1.5 flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={partnerDraft}
                      onChange={(e) => setPartnerDraft(e.target.value)}
                      placeholder="partner@example.com"
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[42px]"
                    />
                    <button
                      type="submit"
                      disabled={partnerSaving}
                      className="px-4 py-2.5 rounded-xl bg-[#2B2420] text-white text-sm font-medium hover:bg-[#3F3631] disabled:opacity-60 min-h-[42px] whitespace-nowrap"
                    >
                      {partnerSaving ? 'Saving...' : 'Save email'}
                    </button>
                    {space.partnerEmail && (
                      <button
                        type="button"
                        disabled={partnerSaving}
                        onClick={async () => {
                          setPartnerDraft('');
                          setPartnerSaving(true);
                          try {
                            await onSavePartnerEmail('');
                            setPartnerMsg('Partner access removed.');
                          } finally {
                            setPartnerSaving(false);
                          }
                        }}
                        className="px-3.5 py-2.5 rounded-xl border border-[#E9CFD6] text-xs font-medium text-[#964555] hover:bg-[#F9EBEF] min-h-[42px]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </label>
                {partnerMsg && (
                  <p className="text-xs text-[#2F4A3A] bg-[#EAF1EC] border border-[#C9D9CF] rounded-lg px-3 py-2">
                    {partnerMsg}
                  </p>
                )}
              </form>
            ) : (
              <p className="text-xs text-[#6B5F56]">
                Only the space owner ({space.ownerEmail}) can change who has access.
              </p>
            )}
          </div>
        </section>

        {/* Units, Language, PIN, App Install, Export & Privacy Controls */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Install Native App Card */}
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-lg text-[#2B2420]">Install on phone</h2>
            <p className="text-xs text-[#6B5F56] leading-relaxed">
              Add Thuli to your home screen for full-screen native use and offline access.
            </p>
            <PWAInstallButton variant="card" />
          </div>

          {/* Language Toggle */}
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#B85D6E]" />
              <h2 className="font-display text-lg text-[#2B2420]">Language</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`rounded-xl border text-sm font-medium min-h-[42px] ${
                  lang === 'en'
                    ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                    : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('ta')}
                className={`rounded-xl border text-sm font-medium font-tamil min-h-[42px] ${
                  lang === 'ta'
                    ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                    : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                }`}
              >
                தமிழ்
              </button>
            </div>
          </div>

          {/* Discreet 4-Digit App PIN Lock */}
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#6E506B]" />
              <h2 className="font-display text-lg text-[#2B2420]">App passcode lock</h2>
            </div>
            <p className="text-xs text-[#6B5F56] leading-relaxed">
              Protect her logs and your private chat with a 4-digit PIN on this device.
            </p>
            <form onSubmit={(e) => void handleSavePin(e)} className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder={pinEnabled ? 'New 4 digits' : 'Set 4 digits'}
                className="flex-1 px-3 py-2 rounded-xl border border-[#DCD2C7] text-sm font-mono-nums tracking-widest bg-[#FAF6F1]/50 min-h-[40px]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#2B2420] text-white text-xs font-medium min-h-[40px]"
              >
                {pinEnabled ? 'Update' : 'Enable'}
              </button>
            </form>
            {pinEnabled && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#2B2420]">
                  <input
                    type="checkbox"
                    checked={autoLock}
                    onChange={(e) => {
                      setAutoLock(e.target.checked);
                      setPinAutoLock(e.target.checked);
                    }}
                    className="accent-[#B85D6E]"
                  />
                  Auto-lock on return
                </label>
                <button
                  type="button"
                  onClick={() => {
                    clearPinLock();
                    setPinEnabled(false);
                    setPinMsg('Passcode removed.');
                  }}
                  className="text-xs text-[#964555] hover:underline"
                >
                  Remove PIN
                </button>
              </div>
            )}
            {pinMsg && <p className="text-[11px] text-[#2F4A3A]">{pinMsg}</p>}
          </div>

          {/* Alerts & Worldwide Call Reliability */}
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#4E6E5B]" />
              <h2 className="font-display text-lg text-[#2B2420]">Phone alerts &amp; calls</h2>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleNotifications()}
              className={`w-full py-2.5 rounded-xl border text-xs font-medium min-h-[42px] ${
                notifEnabled
                  ? 'bg-[#EAF1EC] border-[#C9D9CF] text-[#2F4A3A]'
                  : 'bg-[#FAF6F1] border-[#DCD2C7] text-[#2B2420]'
              }`}
            >
              {notifEnabled ? 'Alerts enabled (tap to pause)' : 'Enable message & call alerts'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !soundOn;
                  setSoundEnabled(next);
                  setSoundOn(next);
                  setNotifMsg(next ? 'Ringtone & chimes turned on.' : 'Ringtone & chimes muted.');
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-medium min-h-[38px] ${
                  soundOn
                    ? 'bg-[#F9EBEF] border-[#E9CFD6] text-[#964555]'
                    : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                }`}
              >
                {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {soundOn ? 'Sound on' : 'Sound muted'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playTestAlert();
                  sendLocalNotification(
                    'Thuli test alert',
                    'Ringtone, vibration, and notifications are working!',
                    'thuli-test',
                    { requireInteraction: false, vibrate: [300, 120, 300] },
                  );
                  setNotifMsg('Played test ringtone & sent a sample alert.');
                }}
                className="py-2 rounded-xl border border-[#DCD2C7] bg-white text-[#2B2420] text-xs font-medium hover:bg-[#FAF6F1] min-h-[38px]"
              >
                Test ring &amp; alert
              </button>
            </div>
            <p className="text-[11px] text-[#6B5F56] leading-relaxed">
              Tap <strong>Test ring &amp; alert</strong> once on each phone so your browser unlocks ringing sound and vibration. Live call rings, heartbeats, and care alerts work <strong>100% free on Spark</strong> while Thuli is open or installed on your Home Screen. (Closed-app background push would require an optional Cloud Function + VAPID key on Firebase Blaze.)
            </p>
            {notifMsg && <p className="text-[11px] text-[#2F4A3A]">{notifMsg}</p>}
            <div className="pt-2 border-t border-[#F3ECE3] flex items-start gap-2 text-[11px] text-[#6B5F56]">
              <PhoneCall className="w-3.5 h-3.5 text-[#4E6E5B] mt-0.5 shrink-0" />
              <span>
                {hasTurnRelayConfigured
                  ? 'TURN relay active — calls connect reliably across mobile carriers worldwide.'
                  : 'Using free direct STUN calling. Add optional TURN relay env vars in Vercel for strict carrier firewalls.'}
              </span>
            </div>
          </div>

          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg text-[#2B2420]">Display units</h2>

            <div>
              <span className="text-xs text-[#6B5F56] block mb-1.5">Temperature (BBT)</span>
              <div className="grid grid-cols-2 gap-2">
                {(['C', 'F'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onUpdateUnits(u, profile.preferredWaterUnit)}
                    className={`rounded-lg border text-sm font-medium min-h-[42px] ${
                      profile.preferredTempUnit === u
                        ? 'bg-[#F2ECF1] border-[#6E506B] text-[#6E506B]'
                        : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                    }`}
                  >
                    °{u}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs text-[#6B5F56] block mb-1.5">Hydration</span>
              <div className="grid grid-cols-2 gap-2">
                {(['L', 'oz'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onUpdateUnits(profile.preferredTempUnit, u)}
                    className={`rounded-lg border text-sm font-medium min-h-[42px] ${
                      profile.preferredWaterUnit === u
                        ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                        : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                    }`}
                  >
                    {u === 'L' ? 'Liters (L)' : 'Ounces (oz)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#4E6E5B] mt-0.5 shrink-0" />
              <div>
                <h2 className="font-display text-lg text-[#2B2420] leading-tight">Cloud sync &amp; backup</h2>
                <p className="text-xs text-[#6B5F56] mt-1 leading-relaxed break-all">
                  Signed in as {userEmail}. Changes sync across both authorized accounts.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {snapshot.futureCycles.length > 0 && (
                <button
                  type="button"
                  onClick={() => downloadForecastIcs(snapshot, profile.displayName || 'Thuli')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#C9D9CF] bg-[#EAF1EC]/60 text-sm font-medium text-[#2F4A3A] hover:bg-[#EAF1EC] min-h-[42px]"
                >
                  <CalendarPlus className="w-4 h-4" />
                  Phone calendar (.ics)
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => downloadCyclesCsv(cycles, profile.typicalPeriodLength)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCD2C7] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Cycles CSV
                </button>
                <button
                  type="button"
                  onClick={() => downloadDailyLogsCsv(dailyLogs)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCD2C7] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Logs CSV
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportJson}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCD2C7] text-sm font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[42px]"
              >
                <Download className="w-4 h-4" />
                Export JSON backup
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  setImportError('');
                  fileInputRef.current?.click();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCD2C7] text-sm font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[42px]"
              >
                <Upload className="w-4 h-4" />
                Restore JSON backup
              </button>
              {importError && (
                <p className="text-xs text-[#964555] bg-[#F9EBEF] border border-[#E9CFD6] rounded-lg px-3 py-2">
                  {importError}
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-[#F3ECE3] space-y-2">
              <button
                type="button"
                onClick={onSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2B2420] text-white text-sm font-medium hover:bg-[#3F3631] min-h-[44px]"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>

              {!confirmingReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E9CFD6] text-xs font-medium text-[#964555] hover:bg-[#F9EBEF] min-h-[40px]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear all cycles &amp; logs
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-[#F9EBEF] border border-[#E9CFD6] space-y-2.5">
                  <p className="text-xs text-[#6B2F3B] leading-relaxed">
                    Are you sure? This permanently erases all cycles, logs, meds, and reminders in your shared space.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setConfirmingReset(false);
                        await onResetAll();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#964555] text-white text-xs font-medium hover:bg-[#7D3846] min-h-[38px]"
                    >
                      Confirm clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="px-3 py-2 rounded-lg bg-white border border-[#DCD2C7] text-[#2B2420] text-xs font-medium hover:bg-[#FAF6F1] min-h-[38px]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
