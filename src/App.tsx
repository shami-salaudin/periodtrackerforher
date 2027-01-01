/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signOut,
  User,
} from 'firebase/auth';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CalendarHeart,
  CalendarPlus,
  FileText,
  Heart,
  Home,
  Lock,
  LogOut,
  MailCheck,
  MessageCircleHeart,
  User as UserIcon,
  Video,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { CalendarView } from './components/CalendarView';
import { ChatView } from './components/ChatView';
import { CycleModal } from './components/CycleModal';
import { DailyLogSheet } from './components/DailyLogSheet';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GuideView } from './components/GuideView';
import { IntakeWizard } from './components/IntakeWizard';
import { MemoriesView } from './components/MemoriesView';
import { MonthlyCheckupModal } from './components/MonthlyCheckupModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { getPinAutoLock, hasPinLock, PinLockScreen } from './components/PinLockScreen';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReliefModeModal } from './components/ReliefModeModal';
import { RemindersView } from './components/RemindersView';
import { ReportView } from './components/ReportView';
import { SignInScreen } from './components/SignInScreen';
import { Toast, ToastMessage } from './components/Toast';
import { TodayView } from './components/TodayView';
import { VideoCallOverlay } from './components/VideoCallOverlay';
import { buildCycleSnapshot } from './lib/analytics';
import {
  CallSession,
  ChatMessage,
  sendChatMessage,
  subscribeActiveCall,
  subscribeMessages,
  subscribePresence,
  TypingPresence,
} from './lib/chatService';
import { auth, testConnection } from './lib/firebase';
import { APP_OWNER_NAME, APP_PARTNER_NAME } from './lib/appConfig';
import { HEARTBEAT_SIGNAL_KEY, parseMemoryCategory } from './lib/coupleFeatures';
import { AppLang, getStoredLang, saveStoredLang, STRINGS } from './lib/i18n';
import {
  acknowledgeCareSignal,
  CareSignal,
  CountdownItem,
  MemoryItem,
  sendCareSignal,
  subscribeCareSignals,
  subscribeCountdowns,
  subscribeMemories,
} from './lib/memoryService';
import {
  clearNotificationsByTag,
  sendLocalNotification,
  setAppBadgeCount,
} from './lib/notifications';
import {
  playCareAlertChime,
  playHeartbeatPulseTone,
  playMessageChime,
  unlockAudio,
} from './lib/soundEffects';
import {
  clearLocalStore,
  createDefaultProfile,
  loadLocalStore,
  ThuliStore,
} from './lib/localStore';
import {
  deleteSpaceCycle,
  deleteSpaceDailyLog,
  deleteSpaceMedication,
  deleteSpaceReminder,
  ensureOrLoadSpace,
  loadSpaceData,
  saveSpaceCycle,
  saveSpaceDailyLog,
  saveSpaceMedication,
  saveSpaceProfile,
  saveSpaceReminder,
  SPACE_ID,
  SpaceDoc,
  updatePartnerEmail,
} from './lib/spaceService';
import {
  CycleRecord,
  DailyLog,
  MedicationItem,
  NavTab,
  ReminderItem,
  UserProfile,
} from './types/health';

function ThuliApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [verifyNotice, setVerifyNotice] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyTick, setVerifyTick] = useState(0);

  const [spaceLoading, setSpaceLoading] = useState(false);
  const [space, setSpace] = useState<SpaceDoc | null>(null);
  const [accessDeniedReason, setAccessDeniedReason] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile>(() => createDefaultProfile());
  const [profileExists, setProfileExists] = useState(false);
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>({});
  const [medications, setMedications] = useState<MedicationItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);

  const [pendingLocalImport, setPendingLocalImport] = useState<ThuliStore | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typingList, setTypingList] = useState<TypingPresence[]>([]);
  const [careSignals, setCareSignals] = useState<CareSignal[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [countdowns, setCountdowns] = useState<CountdownItem[]>([]);
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [outgoingCallType, setOutgoingCallType] = useState<'video' | 'audio' | null>(null);
  const [lang, setLang] = useState<AppLang>(() => getStoredLang());
  const [pinLocked, setPinLocked] = useState<boolean>(() => hasPinLock());
  const [showReliefMode, setShowReliefMode] = useState(false);

  const lastMsgIdRef = useRef<string | null>(null);
  const lastSignalIdRef = useRef<string | null>(null);
  const lastCallStampRef = useRef<number>(0);

  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const activeTabRef = useRef<NavTab>('today');
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Unlock Web Audio on first user interaction so incoming calls ring aloud
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('touchstart', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Route taps on service worker notifications back to the right tab
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; tag?: string } | undefined;
      if (data?.type !== 'THULI_NOTIFICATION_CLICK') return;
      if (data.tag === 'thuli-msg' || data.tag === 'thuli-call') {
        setActiveTab('chat');
      } else if (data.tag === 'thuli-care') {
        setActiveTab('today');
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, []);

  const [showMonthlyCheckup, setShowMonthlyCheckup] = useState(false);
  const [logSheetDate, setLogSheetDate] = useState<string | null>(null);
  const [showIntakeModal, setShowIntakeModal] = useState(false);
  const [cycleModalState, setCycleModalState] = useState<{ open: boolean; cycle?: CycleRecord }>({
    open: false,
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3000);
  };

  // Validate Firestore connectivity once on boot
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSpace(null);
        setAccessDeniedReason(null);
        setProfile(createDefaultProfile());
        setProfileExists(false);
        setCycles([]);
        setDailyLogs({});
        setMedications([]);
        setReminders([]);
        setPendingLocalImport(null);
      }
    });
    return unsub;
  }, []);

  // Load 2-person private space when signed in and verified
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    let cancelled = false;
    const boot = async () => {
      setSpaceLoading(true);
      setAccessDeniedReason(null);
      try {
        const res = await ensureOrLoadSpace(user);
        if (cancelled) return;
        if (res.status === 'denied') {
          setSpace(null);
          setAccessDeniedReason(res.reason);
          return;
        }
        setSpace(res.space);
        const data = await loadSpaceData(res.space.spaceId);
        if (cancelled) return;

        setProfile(data.profile ? { ...createDefaultProfile(), ...data.profile } : createDefaultProfile());
        setProfileExists(data.profileExists);
        setCycles(data.cycles);
        setDailyLogs(data.dailyLogs);
        setMedications(data.medications);
        setReminders(data.reminders);

        // If cloud space is empty, check if earlier device-local records exist to offer one-tap import
        const cloudEmpty =
          !data.profileExists &&
          data.cycles.length === 0 &&
          Object.keys(data.dailyLogs).length === 0;
        if (cloudEmpty) {
          const local = loadLocalStore();
          const hasLocalData =
            local.cycles.length > 0 ||
            Object.keys(local.dailyLogs).length > 0 ||
            local.profile.onboardingCompleted;
          if (hasLocalData) setPendingLocalImport(local);
        }
      } finally {
        if (!cancelled) setSpaceLoading(false);
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid, user?.emailVerified, verifyTick]);

  // Auto-lock discreet 4-digit PIN when returning to the app
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && hasPinLock() && getPinAutoLock()) {
        setPinLocked(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Live 2-person chat, typing presence, care signals, memories, countdowns & incoming call listeners
  useEffect(() => {
    if (!authReady || !user || !space) {
      setMessages([]);
      setTypingList([]);
      setCareSignals([]);
      setMemories([]);
      setCountdowns([]);
      setActiveCall(null);
      return;
    }
    const unsubMsgs = subscribeMessages(
      space.spaceId,
      (items) => {
        const newest = items[items.length - 1];
        if (
          newest &&
          lastMsgIdRef.current &&
          newest.id !== lastMsgIdRef.current &&
          newest.ownerId !== user.uid
        ) {
          if (document.hidden || activeTabRef.current !== 'chat') {
            playMessageChime();
            sendLocalNotification(
              `${newest.senderName} · Thuli`,
              newest.kind === 'pulse' ? 'Sent you a Thinking of you pulse ♡' : newest.text,
              'thuli-msg',
              { vibrate: [160, 80, 160], renotify: true, url: '/' },
            );
          }
        }
        if (newest) lastMsgIdRef.current = newest.id;
        setMessages(items);
      },
      () => {
        // Quietly handle listener errors during sign-out
      },
    );
    const unsubPresence = subscribePresence(space.spaceId, setTypingList);
    const unsubSignals = subscribeCareSignals(space.spaceId, (items) => {
      const newest = items[0];
      if (
        newest &&
        lastSignalIdRef.current &&
        newest.id !== lastSignalIdRef.current &&
        newest.ownerId !== user.uid &&
        !newest.acknowledged
      ) {
        if (newest.signalKey === HEARTBEAT_SIGNAL_KEY) {
          playHeartbeatPulseTone();
        } else {
          playCareAlertChime();
        }
        sendLocalNotification(
          newest.signalKey === HEARTBEAT_SIGNAL_KEY
            ? `${newest.senderName} sent a heartbeat ♡`
            : `${newest.senderName} needs care`,
          newest.label,
          'thuli-care',
          { requireInteraction: true, renotify: true, vibrate: [250, 100, 250], url: '/' },
        );
      }
      if (newest) lastSignalIdRef.current = newest.id;
      setCareSignals(items);
    });
    const unsubMemories = subscribeMemories(space.spaceId, setMemories);
    const unsubCountdowns = subscribeCountdowns(space.spaceId, setCountdowns);
    const unsubCall = subscribeActiveCall(
      space.spaceId,
      (call) => {
        if (
          call &&
          call.status === 'ringing' &&
          call.ownerId !== user.uid &&
          (call.updatedAt?.toMillis?.() ?? 0) !== lastCallStampRef.current
        ) {
          lastCallStampRef.current = call.updatedAt?.toMillis?.() ?? Date.now();
          sendLocalNotification(
            `Incoming ${call.callType} call`,
            `${call.callerName} is calling you privately on Thuli`,
            'thuli-call',
            {
              requireInteraction: true,
              renotify: true,
              vibrate: [600, 220, 600, 220, 600],
              url: '/',
            },
          );
        } else if (!call || call.status !== 'ringing') {
          clearNotificationsByTag('thuli-call');
        }
        setActiveCall(call);
      },
      () => {
        // Quietly handle listener errors during sign-out
      },
    );
    return () => {
      unsubMsgs();
      unsubPresence();
      unsubSignals();
      unsubMemories();
      unsubCountdowns();
      unsubCall();
    };
  }, [authReady, user?.uid, space?.spaceId]);

  const snapshot = useMemo(
    () => buildCycleSnapshot(profile, cycles, todayKey),
    [profile, cycles, todayKey],
  );

  const activeUid = user?.uid || '';
  const unreadCount = useMemo(
    () =>
      activeUid
        ? messages.filter((m) => m.ownerId !== activeUid && !(m.readBy || []).includes(activeUid)).length
        : 0,
    [messages, activeUid],
  );

  // Sync home-screen app icon badge and flash browser tab title on incoming call / unread messages
  useEffect(() => {
    const incomingRinging = Boolean(
      activeCall && activeCall.status === 'ringing' && activeUid && activeCall.ownerId !== activeUid,
    );
    setAppBadgeCount(incomingRinging ? Math.max(1, unreadCount) : unreadCount);

    const baseTitle = 'Thuli — Private Care & Chat';
    if (!incomingRinging) {
      document.title = unreadCount > 0 ? `(${unreadCount}) ${baseTitle}` : baseTitle;
      return undefined;
    }

    let toggle = false;
    const callerLabel = activeCall?.callerName || 'Partner';
    const flash = () => {
      toggle = !toggle;
      document.title = toggle ? `Incoming call · ${callerLabel}` : baseTitle;
    };
    flash();
    const id = window.setInterval(flash, 1000);
    return () => {
      window.clearInterval(id);
      document.title = unreadCount > 0 ? `(${unreadCount}) ${baseTitle}` : baseTitle;
    };
  }, [activeCall, activeUid, unreadCount]);

  const handleSignedIn = (justCreatedEmailAccount?: boolean) => {
    if (justCreatedEmailAccount && auth.currentUser && !auth.currentUser.emailVerified) {
      sendEmailVerification(auth.currentUser)
        .then(() => setVerifyNotice('Verification link sent to your inbox.'))
        .catch(() => setVerifyNotice('Tap Resend verification email below to verify your account.'));
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setVerifyBusy(true);
    setVerifyNotice('');
    try {
      await sendEmailVerification(auth.currentUser);
      setVerifyNotice('Verification link sent — check your inbox (and spam folder).');
    } catch {
      setVerifyNotice('Please wait a moment before requesting another verification email.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!auth.currentUser) return;
    setVerifyBusy(true);
    setVerifyNotice('');
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshed = auth.currentUser;
      if (refreshed && refreshed.emailVerified) {
        setUser(refreshed);
        setVerifyTick((v) => v + 1);
      } else {
        setVerifyNotice('Still waiting for email verification. Click the link in your inbox first.');
      }
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const uid = user?.uid || '';
  const spaceId = space?.spaceId || SPACE_ID;
  const isOwner = Boolean(space && user && user.uid === space.ownerUid);

  const handleCompleteIntake = async (nextProfile: UserProfile, extraPastDates: string[]) => {
    const cleanProfile: UserProfile = {
      ...nextProfile,
      ownerId: uid,
      onboardingCompleted: true,
    };
    await saveSpaceProfile(spaceId, uid, cleanProfile, profileExists);
    setProfile(cleanProfile);
    setProfileExists(true);

    const existingStarts = new Set(cycles.map((c) => c.startDate));
    const created: CycleRecord[] = [];
    for (const dateStr of extraPastDates) {
      if (existingStarts.has(dateStr)) continue;
      const newCycle: CycleRecord = {
        id: `cyc-${dateStr.replace(/-/g, '')}-${Math.random().toString(36).slice(2, 5)}`,
        ownerId: uid,
        startDate: dateStr,
        periodLength: nextProfile.typicalPeriodLength || 5,
        overallFlow: nextProfile.typicalFlow || 'moderate',
        peakPain: nextProfile.baselinePainLevel ?? 4,
        notes: '',
      };
      await saveSpaceCycle(spaceId, uid, newCycle, false);
      created.push(newCycle);
    }
    if (created.length > 0) {
      setCycles((prev) =>
        [...prev, ...created].sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
    }
    setShowIntakeModal(false);
    showToast('Profile saved');
  };

  const handleSaveMonthlyCheckup = async (payload: {
    cycle: Omit<CycleRecord, 'createdAt' | 'updatedAt'>;
    dayLogs: Omit<DailyLog, 'createdAt' | 'updatedAt'>[];
  }) => {
    const existingCycle = cycles.some((c) => c.id === payload.cycle.id);
    await saveSpaceCycle(spaceId, uid, payload.cycle, existingCycle);

    setCycles((prev) => {
      const filtered = prev.filter(
        (c) => c.id !== payload.cycle.id && c.startDate !== payload.cycle.startDate,
      );
      return [...filtered, { ...payload.cycle, ownerId: uid }].sort((a, b) =>
        a.startDate.localeCompare(b.startDate),
      );
    });

    await Promise.all(
      payload.dayLogs.map((dl) =>
        saveSpaceDailyLog(spaceId, uid, dl, Boolean(dailyLogs[dl.dateKey])),
      ),
    );
    setDailyLogs((prev) => {
      const next = { ...prev };
      for (const dl of payload.dayLogs) next[dl.dateKey] = { ...dl, ownerId: uid };
      return next;
    });

    if (!profile.lastPeriodStartDate || payload.cycle.startDate >= profile.lastPeriodStartDate) {
      const updatedProfile: UserProfile = {
        ...profile,
        lastPeriodStartDate: payload.cycle.startDate,
        onboardingCompleted: true,
      };
      await saveSpaceProfile(spaceId, uid, updatedProfile, profileExists);
      setProfile(updatedProfile);
      setProfileExists(true);
    }

    setShowMonthlyCheckup(false);
    showToast('Monthly check-up saved');
  };

  const handleSaveComfort = async (
    fields: Pick<UserProfile, 'partnerName' | 'comfortDrink' | 'comfortSnack' | 'comfortItem' | 'comfortNote'>,
  ) => {
    const updatedProfile: UserProfile = { ...profile, ...fields };
    await saveSpaceProfile(spaceId, uid, updatedProfile, profileExists);
    setProfile(updatedProfile);
    setProfileExists(true);
    showToast('Comfort card saved');
  };

  const handleSaveDailyLog = async (
    logData: Omit<DailyLog, 'createdAt' | 'updatedAt'>,
    markCycleStart: boolean,
  ) => {
    const existsLog = Boolean(dailyLogs[logData.dateKey]);
    await saveSpaceDailyLog(spaceId, uid, logData, existsLog);
    setDailyLogs((prev) => ({ ...prev, [logData.dateKey]: { ...logData, ownerId: uid } }));

    if (markCycleStart && !cycles.some((c) => c.startDate === logData.dateKey)) {
      const newCycle: CycleRecord = {
        id: `cyc-${logData.dateKey.replace(/-/g, '')}-${Math.random().toString(36).slice(2, 5)}`,
        ownerId: uid,
        startDate: logData.dateKey,
        periodLength: profile.typicalPeriodLength || 5,
        overallFlow:
          logData.flow === 'heavy' ? 'heavy' : logData.flow === 'light' ? 'light' : 'moderate',
        peakPain: logData.painLevel,
        notes: '',
      };
      await saveSpaceCycle(spaceId, uid, newCycle, false);
      setCycles((prev) =>
        [...prev, newCycle].sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
      const updatedProfile: UserProfile = {
        ...profile,
        lastPeriodStartDate:
          !profile.lastPeriodStartDate || logData.dateKey >= profile.lastPeriodStartDate
            ? logData.dateKey
            : profile.lastPeriodStartDate,
      };
      await saveSpaceProfile(spaceId, uid, updatedProfile, profileExists);
      setProfile(updatedProfile);
      setProfileExists(true);
    }

    setLogSheetDate(null);
    showToast(markCycleStart ? 'Log saved & new cycle started' : 'Daily log saved');
  };

  const handleQuickUpdateDay = async (
    dateKey: string,
    patch: Partial<Omit<DailyLog, 'createdAt' | 'updatedAt'>>,
    options?: { markCycleStart?: boolean; toastMessage?: string },
  ) => {
    const existing = dailyLogs[dateKey];
    const updatedLog: Omit<DailyLog, 'createdAt' | 'updatedAt'> = {
      ...(existing || {}),
      ownerId: uid,
      dateKey,
      flow: patch.flow ?? existing?.flow ?? 'none',
      painLevel: patch.painLevel ?? existing?.painLevel ?? 0,
      energy: patch.energy ?? existing?.energy ?? 3,
      stress: patch.stress ?? existing?.stress ?? 2,
      ...patch,
    };
    await saveSpaceDailyLog(spaceId, uid, updatedLog, Boolean(existing));
    setDailyLogs((prev) => ({ ...prev, [dateKey]: updatedLog }));

    if (options?.markCycleStart && !cycles.some((c) => c.startDate === dateKey)) {
      const newCycle: CycleRecord = {
        id: `cyc-${dateKey.replace(/-/g, '')}-${Math.random().toString(36).slice(2, 5)}`,
        ownerId: uid,
        startDate: dateKey,
        periodLength: profile.typicalPeriodLength || 5,
        overallFlow:
          updatedLog.flow === 'heavy' ? 'heavy' : updatedLog.flow === 'light' ? 'light' : 'moderate',
        peakPain: updatedLog.painLevel,
        notes: '',
      };
      await saveSpaceCycle(spaceId, uid, newCycle, false);
      setCycles((prev) =>
        [...prev, newCycle].sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
      const updatedProfile: UserProfile = {
        ...profile,
        lastPeriodStartDate:
          !profile.lastPeriodStartDate || dateKey >= profile.lastPeriodStartDate
            ? dateKey
            : profile.lastPeriodStartDate,
      };
      await saveSpaceProfile(spaceId, uid, updatedProfile, profileExists);
      setProfile(updatedProfile);
      setProfileExists(true);
    }

    if (options?.toastMessage) {
      showToast(options.toastMessage, 'success');
    }
  };

  const handleDeleteDailyLog = async (dateKey: string) => {
    await deleteSpaceDailyLog(spaceId, dateKey);
    setDailyLogs((prev) => {
      const next = { ...prev };
      delete next[dateKey];
      return next;
    });
    setLogSheetDate(null);
    showToast('Log removed', 'info');
  };

  const handleToggleMedTaken = async (dateKey: string, medId: string) => {
    const existing = dailyLogs[dateKey];
    const currentTaken = existing?.medicationsTaken || [];
    const nextTaken = currentTaken.includes(medId)
      ? currentTaken.filter((id) => id !== medId)
      : [...currentTaken, medId];

    const updatedLog: Omit<DailyLog, 'createdAt' | 'updatedAt'> = {
      ...(existing || {}),
      ownerId: uid,
      dateKey,
      flow: existing?.flow || 'none',
      painLevel: existing?.painLevel ?? 0,
      energy: existing?.energy ?? 3,
      stress: existing?.stress ?? 2,
      medicationsTaken: nextTaken,
    };
    await saveSpaceDailyLog(spaceId, uid, updatedLog, Boolean(existing));
    setDailyLogs((prev) => ({ ...prev, [dateKey]: updatedLog }));
  };

  const handleSaveCycle = async (
    cycleData: Omit<CycleRecord, 'createdAt' | 'updatedAt'>,
    isExisting: boolean,
  ) => {
    await saveSpaceCycle(spaceId, uid, cycleData, isExisting);
    setCycles((prev) => {
      const filtered = prev.filter((c) => c.id !== cycleData.id);
      return [...filtered, { ...cycleData, ownerId: uid }].sort((a, b) =>
        a.startDate.localeCompare(b.startDate),
      );
    });
    setCycleModalState({ open: false });
    showToast(isExisting ? 'Cycle updated' : 'Cycle added');
  };

  const handleDeleteCycle = async (cycleId: string) => {
    await deleteSpaceCycle(spaceId, cycleId);
    setCycles((prev) => prev.filter((c) => c.id !== cycleId));
    setCycleModalState({ open: false });
    showToast('Cycle deleted', 'info');
  };

  const handleSaveMedication = async (
    med: Omit<MedicationItem, 'createdAt' | 'updatedAt'>,
    isExisting: boolean,
  ) => {
    await saveSpaceMedication(spaceId, uid, med, isExisting);
    setMedications((prev) =>
      isExisting ? prev.map((m) => (m.id === med.id ? med : m)) : [...prev, med],
    );
    showToast(isExisting ? 'Medication updated' : 'Medication added');
  };

  const handleDeleteMedication = async (id: string) => {
    await deleteSpaceMedication(spaceId, id);
    setMedications((prev) => prev.filter((m) => m.id !== id));
    showToast('Item removed', 'info');
  };

  const handleSaveReminder = async (
    rem: Omit<ReminderItem, 'createdAt' | 'updatedAt'>,
    isExisting: boolean,
  ) => {
    await saveSpaceReminder(spaceId, uid, rem, isExisting);
    setReminders((prev) =>
      isExisting ? prev.map((r) => (r.id === rem.id ? rem : r)) : [...prev, rem],
    );
    showToast(isExisting ? 'Reminder updated' : 'Reminder added');
  };

  const handleDeleteReminder = async (id: string) => {
    await deleteSpaceReminder(spaceId, id);
    setReminders((prev) => prev.filter((r) => r.id !== id));
    showToast('Reminder removed', 'info');
  };

  const handleUpdateUnits = async (tempUnit: 'C' | 'F', waterUnit: 'L' | 'oz') => {
    const updatedProfile: UserProfile = {
      ...profile,
      preferredTempUnit: tempUnit,
      preferredWaterUnit: waterUnit,
    };
    await saveSpaceProfile(spaceId, uid, updatedProfile, profileExists);
    setProfile(updatedProfile);
    setProfileExists(true);
    showToast('Units updated');
  };

  const handleUpdateGoals = async (goals: string[]) => {
    const updatedProfile: UserProfile = {
      ...profile,
      trackingGoals: goals,
    };
    await saveSpaceProfile(spaceId, uid, updatedProfile, profileExists);
    setProfile(updatedProfile);
    setProfileExists(true);
    showToast('Care focus updated');
  };

  const handleSaveDoctorQuestions = async (questions: string) => {
    const updatedProfile: UserProfile = { ...profile, doctorQuestions: questions };
    await saveSpaceProfile(spaceId, uid, updatedProfile, profileExists);
    setProfile(updatedProfile);
    setProfileExists(true);
    showToast('Doctor notes saved');
  };

  const handleSavePartnerEmail = async (partnerEmail: string) => {
    if (!space) return;
    const updated = await updatePartnerEmail(space, partnerEmail);
    setSpace(updated);
    showToast(partnerEmail ? 'Partner email saved' : 'Partner access removed');
  };

  const handleImportBackup = async (data: Partial<ThuliStore>) => {
    if (data.profile) {
      const nextProf: UserProfile = {
        ...createDefaultProfile(),
        ...data.profile,
        ownerId: uid,
      };
      await saveSpaceProfile(spaceId, uid, nextProf, profileExists);
      setProfile(nextProf);
      setProfileExists(true);
    }
    if (Array.isArray(data.cycles)) {
      const existingIds = new Set(cycles.map((c) => c.id));
      for (const c of data.cycles) {
        if (!c?.id || !c?.startDate) continue;
        await saveSpaceCycle(spaceId, uid, c, existingIds.has(c.id));
      }
      setCycles((prev) => {
        const map = new Map(prev.map((c) => [c.id, c]));
        for (const c of data.cycles || []) if (c?.id && c?.startDate) map.set(c.id, { ...c, ownerId: uid });
        return Array.from(map.values()).sort((a, b) => a.startDate.localeCompare(b.startDate));
      });
    }
    if (data.dailyLogs && typeof data.dailyLogs === 'object') {
      const entries = Object.values(data.dailyLogs);
      for (const dl of entries) {
        if (!dl?.dateKey) continue;
        await saveSpaceDailyLog(spaceId, uid, dl, Boolean(dailyLogs[dl.dateKey]));
      }
      setDailyLogs((prev) => {
        const next = { ...prev };
        for (const dl of entries) if (dl?.dateKey) next[dl.dateKey] = { ...dl, ownerId: uid };
        return next;
      });
    }
    if (Array.isArray(data.medications)) {
      const existingIds = new Set(medications.map((m) => m.id));
      for (const m of data.medications) {
        if (!m?.id || !m?.name) continue;
        await saveSpaceMedication(spaceId, uid, m, existingIds.has(m.id));
      }
      setMedications(data.medications);
    }
    if (Array.isArray(data.reminders)) {
      const existingIds = new Set(reminders.map((r) => r.id));
      for (const r of data.reminders) {
        if (!r?.id || !r?.title) continue;
        await saveSpaceReminder(spaceId, uid, r, existingIds.has(r.id));
      }
      setReminders(data.reminders);
    }
    showToast('Backup synced to your private space');
  };

  const handleResetAll = async () => {
    for (const c of cycles) await deleteSpaceCycle(spaceId, c.id);
    for (const dk of Object.keys(dailyLogs)) await deleteSpaceDailyLog(spaceId, dk);
    for (const m of medications) await deleteSpaceMedication(spaceId, m.id);
    for (const r of reminders) await deleteSpaceReminder(spaceId, r.id);
    const blank = { ...createDefaultProfile(), ownerId: uid };
    await saveSpaceProfile(spaceId, uid, blank, profileExists);
    setProfile(blank);
    setProfileExists(true);
    setCycles([]);
    setDailyLogs({});
    setMedications([]);
    setReminders([]);
    setActiveTab('today');
    showToast('All space records cleared', 'info');
  };

  // Gate 1: Waiting for Firebase Auth
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-3xl text-[#2B2420]">
            Thuli <span className="font-tamil text-base text-[#B85D6E]">துளி</span>
          </p>
          <p className="text-xs text-[#6B5F56] inline-flex items-center gap-1.5 justify-center">
            <Heart className="w-3 h-3 fill-[#B85D6E] text-[#B85D6E]" />
            Made with love for {APP_PARTNER_NAME}...
          </p>
        </div>
      </div>
    );
  }

  // Gate 2: Not signed in -> simple 2-option login screen
  if (!user) {
    return <SignInScreen onSignedIn={handleSignedIn} />;
  }

  // Gate 3: Signed in with unverified Email/Password account
  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white border border-[#E8DFD5] rounded-3xl p-8 text-center space-y-5">
          <MailCheck className="w-8 h-8 text-[#B85D6E] mx-auto" />
          <div className="space-y-2">
            <h1 className="font-display text-2xl text-[#2B2420]">Verify your email</h1>
            <p className="text-sm text-[#6B5F56] leading-relaxed">
              We need to confirm <strong className="text-[#2B2420]">{user.email}</strong> before unlocking this private space. Open the verification link in your inbox, then tap below.
            </p>
          </div>
          {verifyNotice && (
            <p className="text-xs text-[#2F4A3A] bg-[#EAF1EC] border border-[#C9D9CF] rounded-xl px-3.5 py-2.5">
              {verifyNotice}
            </p>
          )}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={verifyBusy}
              onClick={handleCheckVerified}
              className="w-full py-3 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] disabled:opacity-60 min-h-[46px]"
            >
              I&apos;ve verified — continue
            </button>
            <button
              type="button"
              disabled={verifyBusy}
              onClick={handleResendVerification}
              className="w-full py-2.5 rounded-xl border border-[#DCD2C7] text-sm font-medium text-[#2B2420] hover:bg-[#FAF6F1] disabled:opacity-60 min-h-[44px]"
            >
              Resend verification email
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full py-2 text-xs text-[#6B5F56] hover:text-[#2B2420]"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 4: Loading space / access check
  if (spaceLoading) {
    return (
      <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-3xl text-[#2B2420]">
            Thuli <span className="font-tamil text-base text-[#B85D6E]">துளி</span>
          </p>
          <p className="text-xs text-[#6B5F56]">Unlocking your private space...</p>
        </div>
      </div>
    );
  }

  // Gate 5: Third-party / unauthorized email blocked cleanly
  if (accessDeniedReason || !space) {
    return (
      <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white border border-[#E8DFD5] rounded-3xl p-8 text-center space-y-5">
          <Lock className="w-8 h-8 text-[#964555] mx-auto" />
          <div className="space-y-2">
            <h1 className="font-display text-2xl text-[#2B2420]">Private 2-person space</h1>
            <p className="text-sm text-[#6B5F56] leading-relaxed">
              {accessDeniedReason || 'This account does not have access to this Thuli space.'}
            </p>
            <p className="text-xs text-[#6B5F56] pt-1">
              Signed in as <strong className="text-[#2B2420]">{user.email}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#2B2420] text-white text-sm font-medium hover:bg-[#3F3631] min-h-[46px]"
          >
            <LogOut className="w-4 h-4" />
            Sign out &amp; switch account
          </button>
        </div>
      </div>
    );
  }

  // Gate 6: Discreet 4-digit app passcode lock
  if (pinLocked && hasPinLock()) {
    return <PinLockScreen onUnlock={() => setPinLocked(false)} />;
  }

  const t = STRINGS[lang];
  const myChatName = isOwner ? profile.partnerName || APP_OWNER_NAME : profile.displayName || APP_PARTNER_NAME;
  const partnerChatLabel = isOwner ? profile.displayName || APP_PARTNER_NAME : profile.partnerName || APP_OWNER_NAME;

  const handleChangeLang = (next: AppLang) => {
    setLang(next);
    saveStoredLang(next);
  };

  const handleSendPulse = async () => {
    await sendChatMessage(spaceId, user, myChatName, `${myChatName} is thinking of you right now ♡`, {
      kind: 'pulse',
    });
    showToast(`Sent a love pulse to ${partnerChatLabel}.`, 'success');
  };

  const handleSendHeartbeat = async () => {
    const label = `${myChatName} held to send you a live heartbeat ♡`;
    await sendCareSignal(spaceId, user, myChatName, HEARTBEAT_SIGNAL_KEY, label);
    await sendChatMessage(spaceId, user, myChatName, label, { kind: 'pulse' });
    showToast(`Heartbeat reached ${partnerChatLabel} ♡`, 'success');
  };

  const handleSendCareSignal = async (key: string, label: string) => {
    await sendCareSignal(spaceId, user, myChatName, key, label);
    await sendChatMessage(spaceId, user, myChatName, label, { kind: 'care' });
    showToast(`Care signal sent to ${partnerChatLabel}.`, 'success');
  };

  const handleAckCareSignal = async (signalId: string) => {
    await acknowledgeCareSignal(spaceId, signalId);
    showToast('Marked as seen — thank you for caring!', 'success');
  };

  const handleSendQuickNote = async (text: string) => {
    await sendChatMessage(spaceId, user, myChatName, text, { kind: 'text' });
    showToast(`Note sent to ${partnerChatLabel}.`, 'success');
  };

  const reliefVoiceMemory = memories.find((m) => parseMemoryCategory(m).type === 'relief-voice');
  const partnerReliefVoiceUrl = reliefVoiceMemory?.mediaData || null;

  const navItems: { id: NavTab; label: string; icon: typeof Home }[] = [
    { id: 'today', label: t.navToday, icon: Home },
    { id: 'chat', label: t.navChat, icon: MessageCircleHeart },
    { id: 'memories', label: t.navMemories, icon: CalendarHeart },
    { id: 'calendar', label: t.navCalendar, icon: CalendarDays },
    { id: 'analytics', label: t.navAnalytics, icon: BarChart3 },
    { id: 'report', label: t.navReport, icon: FileText },
    { id: 'reminders', label: t.navCare, icon: Bell },
    { id: 'guide', label: t.navGuide, icon: BookOpen },
    { id: 'profile', label: t.navProfile, icon: UserIcon },
  ];

  const mobileTabs: { id: NavTab; label: string; icon: typeof Home }[] = [
    { id: 'today', label: 'Today', icon: Home },
    { id: 'chat', label: 'Chat', icon: MessageCircleHeart },
    { id: 'memories', label: 'Vault', icon: CalendarHeart },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-[#FAF6F1] text-[#2B2420] flex">
      {/* Desktop Fixed Sidebar (240px) */}
      <aside className="hidden lg:flex flex-col w-[240px] shrink-0 border-r border-[#E8DFD5] bg-white/80 sticky top-0 h-screen p-5 justify-between no-print">
        <div className="space-y-6">
          <div className="px-2 flex items-baseline gap-2">
            <span className="font-display text-2xl tracking-tight text-[#2B2420]">Thuli</span>
            <span className="font-tamil text-sm text-[#B85D6E]">துளி</span>
          </div>

          {isOwner ? (
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors min-h-[44px]"
            >
              <MessageCircleHeart className="w-4 h-4" />
              <span>Message {partnerChatLabel}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowMonthlyCheckup(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors min-h-[44px]"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Monthly check-up</span>
            </button>
          )}

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[42px] ${
                    active
                      ? 'bg-[#F9EBEF] text-[#964555]'
                      : 'text-[#6B5F56] hover:bg-[#FAF6F1] hover:text-[#2B2420]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap flex-1 text-left">
                    {item.label}
                  </span>
                  {item.id === 'chat' && unreadCount > 0 && activeTab !== 'chat' && (
                    <span className="w-2 h-2 rounded-full bg-[#B85D6E] shrink-0" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="px-2 pt-4 border-t border-[#EFE7DD] space-y-2.5">
          <PWAInstallButton variant="compact" />
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#2B2420] truncate">
              {isOwner ? myChatName : profile.displayName || APP_PARTNER_NAME}
            </p>
            <p className="text-[11px] text-[#964555] font-display italic inline-flex items-center gap-1">
              <Heart className="w-3 h-3 fill-[#B85D6E] text-[#B85D6E] shrink-0" />
              {profile.partnerName || APP_OWNER_NAME} &amp; {profile.displayName || APP_PARTNER_NAME} · <span className="font-tamil not-italic">அன்புடன்</span>
            </p>
            <p className="text-[10px] text-[#6B5F56]">
              {isOwner ? `Partner Care · ${partnerChatLabel}` : t.ourPrivateSpace}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Compact Top Header (52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#FAF6F1]/90 backdrop-blur-md border-b border-[#E8DFD5] px-4 flex items-center justify-between no-print">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="font-display text-xl text-[#2B2420]">Thuli</span>
            <span className="font-tamil text-xs text-[#B85D6E]">துளி</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              aria-label="User guide"
              className={`w-10 h-10 rounded-full flex items-center justify-center ${
                activeTab === 'guide' ? 'bg-[#F9EBEF] text-[#964555]' : 'text-[#6B5F56]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              aria-label="Doctor report"
              className={`w-10 h-10 rounded-full flex items-center justify-center ${
                activeTab === 'report' ? 'bg-[#F9EBEF] text-[#964555]' : 'text-[#6B5F56]'
              }`}
            >
              <FileText className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Profile settings"
              className={`w-10 h-10 rounded-full flex items-center justify-center ${
                activeTab === 'profile' ? 'bg-[#F9EBEF] text-[#964555]' : 'text-[#6B5F56]'
              }`}
            >
              <UserIcon className="w-4 h-4" />
            </button>
            {isOwner ? (
              <button
                type="button"
                onClick={() => setOutgoingCallType('video')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#B85D6E] text-white text-xs font-medium whitespace-nowrap min-h-[36px]"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Call</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowMonthlyCheckup(true)}
                className="px-3 py-1.5 rounded-lg bg-[#B85D6E] text-white text-xs font-medium whitespace-nowrap min-h-[36px]"
              >
                Check-up
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-9 pb-24 lg:pb-12">
          {pendingLocalImport && (
            <div className="mb-6 p-4 rounded-2xl bg-[#EAF1EC] border border-[#C9D9CF] flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <p className="text-xs text-[#2F4A3A] leading-relaxed">
                Found earlier records saved on this device. Would you like to copy them into your private Firebase space?
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const snap = pendingLocalImport;
                    setPendingLocalImport(null);
                    await handleImportBackup(snap);
                    clearLocalStore();
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#2F4A3A] text-white text-xs font-medium min-h-[36px]"
                >
                  Import now
                </button>
                <button
                  type="button"
                  onClick={() => setPendingLocalImport(null)}
                  className="px-3 py-2 rounded-lg border border-[#C9D9CF] text-xs font-medium text-[#2F4A3A] min-h-[36px]"
                >
                  Skip
                </button>
              </div>
            </div>
          )}

          {activeTab === 'today' && (
            <TodayView
              spaceId={spaceId}
              user={user}
              profile={profile}
              cycles={cycles}
              snapshot={snapshot}
              lang={lang}
              isOwner={isOwner}
              uid={uid}
              careSignals={careSignals}
              memories={memories}
              countdowns={countdowns}
              dailyLogs={dailyLogs}
              medications={medications}
              reminders={reminders}
              selectedDateKey={selectedDateKey}
              onSelectDate={setSelectedDateKey}
              onOpenMonthlyCheckup={() => setShowMonthlyCheckup(true)}
              onOpenLog={(dk) => setLogSheetDate(dk)}
              onOpenReliefMode={() => setShowReliefMode(true)}
              onSendCareSignal={handleSendCareSignal}
              onAckCareSignal={handleAckCareSignal}
              onSendPulse={handleSendPulse}
              onSendHeartbeat={handleSendHeartbeat}
              onSendQuickNote={handleSendQuickNote}
              onStartCall={(type) => setOutgoingCallType(type)}
              onQuickUpdateDay={handleQuickUpdateDay}
              onToggleMedTaken={handleToggleMedTaken}
              onSaveComfort={handleSaveComfort}
              onOpenIntake={() => setShowIntakeModal(true)}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'chat' && (
            <ChatView
              spaceId={spaceId}
              user={user}
              lang={lang}
              myName={myChatName}
              partnerLabel={partnerChatLabel}
              messages={messages}
              typingList={typingList}
              activeCall={activeCall}
              onStartCall={(type) => setOutgoingCallType(type)}
              onSendPulse={handleSendPulse}
            />
          )}

          {activeTab === 'memories' && (
            <MemoriesView
              spaceId={spaceId}
              user={user}
              lang={lang}
              myName={myChatName}
              memories={memories}
              countdowns={countdowns}
              snapshot={snapshot}
              todayLog={dailyLogs[todayKey]}
              careSignals={careSignals}
              isPartnerView={isOwner}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              profile={profile}
              cycles={cycles}
              dailyLogs={dailyLogs}
              snapshot={snapshot}
              onOpenDayLog={(dk) => setLogSheetDate(dk)}
              onAddCycle={() => setCycleModalState({ open: true })}
              onEditCycle={(c) => setCycleModalState({ open: true, cycle: c })}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              profile={profile}
              cycles={cycles}
              dailyLogs={dailyLogs}
              snapshot={snapshot}
              onLogNow={() => setShowMonthlyCheckup(true)}
            />
          )}

          {activeTab === 'report' && (
            <ReportView
              profile={profile}
              cycles={cycles}
              dailyLogs={dailyLogs}
              medications={medications}
              onSaveDoctorQuestions={handleSaveDoctorQuestions}
            />
          )}

          {activeTab === 'reminders' && (
            <RemindersView
              ownerId={uid}
              currentPhase={snapshot.phase}
              medications={medications}
              reminders={reminders}
              onSaveMedication={handleSaveMedication}
              onDeleteMedication={handleDeleteMedication}
              onSaveReminder={handleSaveReminder}
              onDeleteReminder={handleDeleteReminder}
            />
          )}

          {activeTab === 'guide' && <GuideView />}

          {activeTab === 'profile' && (
            <ProfileView
              profile={profile}
              snapshot={snapshot}
              space={space}
              userEmail={user.email || ''}
              isOwner={isOwner}
              lang={lang}
              onChangeLang={handleChangeLang}
              cycles={cycles}
              dailyLogs={dailyLogs}
              medications={medications}
              reminders={reminders}
              onEditQuestionnaire={() => setShowIntakeModal(true)}
              onUpdateUnits={handleUpdateUnits}
              onUpdateGoals={handleUpdateGoals}
              onSavePartnerEmail={handleSavePartnerEmail}
              onImportBackup={handleImportBackup}
              onResetAll={handleResetAll}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E8DFD5] pb-safe no-print">
        <div className="grid grid-cols-5 h-16 items-center">
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  active ? 'text-[#B85D6E]' : 'text-[#6B5F56]'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.id === 'chat' && unreadCount > 0 && activeTab !== 'chat' && (
                  <span className="absolute top-2.5 right-1/4 w-2 h-2 rounded-full bg-[#B85D6E]" />
                )}
                <span className="text-[10px] font-medium mt-1 whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Sheets */}
      {showMonthlyCheckup && (
        <MonthlyCheckupModal
          ownerId={uid}
          defaultPeriodLength={profile.typicalPeriodLength || 5}
          defaultFlow={profile.typicalFlow || 'moderate'}
          defaultPain={profile.baselinePainLevel ?? 4}
          defaultStartDate={todayKey}
          onSaveCheckup={handleSaveMonthlyCheckup}
          onClose={() => setShowMonthlyCheckup(false)}
        />
      )}

      {logSheetDate && (
        <DailyLogSheet
          dateKey={logSheetDate}
          existingLog={dailyLogs[logSheetDate]}
          medications={medications}
          tempUnit={profile.preferredTempUnit}
          waterUnit={profile.preferredWaterUnit}
          ownerId={uid}
          onSave={handleSaveDailyLog}
          onDelete={handleDeleteDailyLog}
          onClose={() => setLogSheetDate(null)}
        />
      )}

      {showIntakeModal && (
        <IntakeWizard
          initialProfile={profile}
          existingCycleStarts={cycles.map((c) => c.startDate)}
          onComplete={handleCompleteIntake}
          onCancel={() => setShowIntakeModal(false)}
          isModal
        />
      )}

      {cycleModalState.open && (
        <CycleModal
          cycle={cycleModalState.cycle}
          defaultPeriodLength={profile.typicalPeriodLength || 5}
          ownerId={uid}
          onSave={handleSaveCycle}
          onDelete={handleDeleteCycle}
          onClose={() => setCycleModalState({ open: false })}
        />
      )}

      {showReliefMode && (
        <ReliefModeModal
          onClose={() => setShowReliefMode(false)}
          partnerName={partnerChatLabel}
          partnerVoiceDataUrl={partnerReliefVoiceUrl}
        />
      )}

      <VideoCallOverlay
        spaceId={spaceId}
        user={user}
        myName={myChatName}
        partnerLabel={partnerChatLabel}
        activeCall={activeCall}
        outgoingType={outgoingCallType}
        onClose={() => setOutgoingCallType(null)}
      />

      <OfflineIndicator />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThuliApp />
    </ErrorBoundary>
  );
}
