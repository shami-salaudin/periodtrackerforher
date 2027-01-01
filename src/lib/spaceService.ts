import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  CycleRecord,
  DailyLog,
  FIELD_LIMITS,
  MedicationItem,
  ReminderItem,
  UserProfile,
} from '../types/health';
import { cleanPayload, db, handleFirestoreError, OperationType } from './firebase';

import {
  APP_OWNER_EMAIL,
  APP_OWNER_NAME,
  APP_PARTNER_NAME,
  APP_SPACE_ID,
} from './appConfig';

export const SPACE_ID = APP_SPACE_ID;
export const OWNER_EMAIL = APP_OWNER_EMAIL;

export interface SpaceDoc {
  spaceId: string;
  ownerUid: string;
  ownerEmail: string;
  partnerEmail?: string;
  memberEmails: string[];
}

function trimStr(val: string | undefined, max: number): string | undefined {
  if (val === undefined) return undefined;
  return val.trim().slice(0, max);
}

function clampNum(val: number | undefined, min: number, max: number): number | undefined {
  if (val === undefined || Number.isNaN(val)) return undefined;
  return Math.min(max, Math.max(min, val));
}

function clampList(arr: string[] | undefined, max: number): string[] | undefined {
  if (!arr) return undefined;
  return arr.filter((x) => typeof x === 'string' && x.trim().length > 0).slice(0, max);
}

function validDateOrOmit(val: string | undefined): string | undefined {
  if (!val) return undefined;
  return /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : undefined;
}

function validTimeOrOmit(val: string | undefined): string | undefined {
  if (!val) return undefined;
  return /^\d{2}:\d{2}$/.test(val) ? val : undefined;
}

export async function ensureOrLoadSpace(
  user: User,
): Promise<{ status: 'ok'; space: SpaceDoc } | { status: 'denied'; reason: string }> {
  const path = `spaces/${SPACE_ID}`;
  const ref = doc(db, 'spaces', SPACE_ID);
  const email = (user.email || '').trim().toLowerCase();

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { status: 'ok', space: snap.data() as SpaceDoc };
    }

    if (email !== OWNER_EMAIL) {
      return {
        status: 'denied',
        reason: 'This private Thuli space has not been activated by its owner yet.',
      };
    }

    const newSpace: SpaceDoc = {
      spaceId: SPACE_ID,
      ownerUid: user.uid,
      ownerEmail: email,
      partnerEmail: '',
      memberEmails: [email],
    };
    await setDoc(ref, {
      ...newSpace,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { status: 'ok', space: newSpace };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
      return {
        status: 'denied',
        reason:
          OWNER_EMAIL && email === OWNER_EMAIL
            ? 'Your email could not be verified yet. Please verify your email and try again.'
            : `This Thuli space belongs strictly to its owner and invited partner. Sign out and sign in with an invited verified email, or ask ${APP_OWNER_NAME} to add access for ${APP_PARTNER_NAME}.`,
      };
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function updatePartnerEmail(space: SpaceDoc, rawEmail: string): Promise<SpaceDoc> {
  const path = `spaces/${space.spaceId}`;
  const cleaned = rawEmail.trim().toLowerCase();
  const nextMembers =
    cleaned && cleaned !== space.ownerEmail
      ? [space.ownerEmail, cleaned]
      : [space.ownerEmail];

  try {
    await updateDoc(doc(db, 'spaces', space.spaceId), {
      partnerEmail: cleaned === space.ownerEmail ? '' : cleaned,
      memberEmails: nextMembers,
      updatedAt: serverTimestamp(),
    });
    return {
      ...space,
      partnerEmail: cleaned === space.ownerEmail ? '' : cleaned,
      memberEmails: nextMembers,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadSpaceData(spaceId: string): Promise<{
  profile: UserProfile | null;
  profileExists: boolean;
  cycles: CycleRecord[];
  dailyLogs: Record<string, DailyLog>;
  medications: MedicationItem[];
  reminders: ReminderItem[];
}> {
  let profile: UserProfile | null = null;
  let profileExists = false;
  const profilePath = `spaces/${spaceId}/profile/baseline`;
  try {
    const snap = await getDoc(doc(db, 'spaces', spaceId, 'profile', 'baseline'));
    if (snap.exists()) {
      profile = snap.data() as UserProfile;
      profileExists = true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  const cycles: CycleRecord[] = [];
  const cyclesPath = `spaces/${spaceId}/cycles`;
  try {
    const q = query(collection(db, cyclesPath), where('spaceId', '==', spaceId), limit(120));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      cycles.push({ ...(d.data() as Omit<CycleRecord, 'id'>), id: d.id });
    });
    cycles.sort((a, b) => a.startDate.localeCompare(b.startDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, cyclesPath);
  }

  const dailyLogs: Record<string, DailyLog> = {};
  const logsPath = `spaces/${spaceId}/dailyLogs`;
  try {
    const q = query(collection(db, logsPath), where('spaceId', '==', spaceId), limit(400));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      dailyLogs[d.id] = d.data() as DailyLog;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, logsPath);
  }

  const medications: MedicationItem[] = [];
  const medsPath = `spaces/${spaceId}/medications`;
  try {
    const q = query(collection(db, medsPath), where('spaceId', '==', spaceId), limit(60));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      medications.push({ ...(d.data() as Omit<MedicationItem, 'id'>), id: d.id });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, medsPath);
  }

  const reminders: ReminderItem[] = [];
  const remPath = `spaces/${spaceId}/reminders`;
  try {
    const q = query(collection(db, remPath), where('spaceId', '==', spaceId), limit(60));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      reminders.push({ ...(d.data() as Omit<ReminderItem, 'id'>), id: d.id });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, remPath);
  }

  return { profile, profileExists, cycles, dailyLogs, medications, reminders };
}

function sanitizeProfileFields(profile: Partial<UserProfile>): Record<string, unknown> {
  return cleanPayload({
    displayName: trimStr(profile.displayName || '', FIELD_LIMITS.displayName) ?? '',
    preferredTempUnit: profile.preferredTempUnit || 'C',
    preferredWaterUnit: profile.preferredWaterUnit || 'L',
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    lastPeriodStartDate: validDateOrOmit(profile.lastPeriodStartDate),
    typicalCycleLength: clampNum(profile.typicalCycleLength ?? 28, 15, 90),
    typicalPeriodLength: clampNum(profile.typicalPeriodLength ?? 5, 1, 20),
    cycleRegularity: profile.cycleRegularity || 'mostly-regular',
    typicalFlow: profile.typicalFlow || 'moderate',
    spottingBetweenPeriods: profile.spottingBetweenPeriods,
    passesClots: profile.passesClots,
    baselinePainLevel: clampNum(profile.baselinePainLevel, 0, 10),
    typicalPainLocations: clampList(profile.typicalPainLocations, FIELD_LIMITS.maxPainLocations),
    pmsLeadDays: clampNum(profile.pmsLeadDays, 0, 20),
    baselineMoodShifts: trimStr(profile.baselineMoodShifts, FIELD_LIMITS.moodShifts),
    baselineSleepHours: clampNum(profile.baselineSleepHours, 0, 24),
    baselineSleepQuality: clampNum(profile.baselineSleepQuality, 1, 5),
    dailyWaterGoalMl: clampNum(profile.dailyWaterGoalMl, 250, 8000),
    baselineStressLevel: clampNum(profile.baselineStressLevel, 1, 5),
    exerciseFrequency: profile.exerciseFrequency,
    caffeineHabits: trimStr(profile.caffeineHabits, FIELD_LIMITS.caffeineHabits),
    trackingGoals: clampList(profile.trackingGoals, FIELD_LIMITS.maxGoals),
    contraceptionMethod: trimStr(profile.contraceptionMethod, FIELD_LIMITS.contraceptionMethod),
    contraceptionStartDate: validDateOrOmit(profile.contraceptionStartDate),
    medicalConditions: clampList(profile.medicalConditions, FIELD_LIMITS.maxConditions),
    allergies: trimStr(profile.allergies, FIELD_LIMITS.allergies),
    obgynNotes: trimStr(profile.obgynNotes, FIELD_LIMITS.obgynNotes),
    ovulationTrackingEnabled: profile.ovulationTrackingEnabled,
    usualOvulationSigns: clampList(profile.usualOvulationSigns, FIELD_LIMITS.maxOvulationSigns),
    baselineBbtC: clampNum(profile.baselineBbtC, 34, 41),
    baselineSkinPatterns: trimStr(profile.baselineSkinPatterns, FIELD_LIMITS.baselineShort),
    baselineCravings: trimStr(profile.baselineCravings, FIELD_LIMITS.baselineShort),
    baselineDigestion: trimStr(profile.baselineDigestion, FIELD_LIMITS.baselineShort),
    doctorQuestions: trimStr(profile.doctorQuestions, FIELD_LIMITS.doctorQuestions),
    partnerName: trimStr(profile.partnerName, FIELD_LIMITS.partnerName),
    comfortDrink: trimStr(profile.comfortDrink, FIELD_LIMITS.comfortDrink),
    comfortSnack: trimStr(profile.comfortSnack, FIELD_LIMITS.comfortSnack),
    comfortItem: trimStr(profile.comfortItem, FIELD_LIMITS.comfortItem),
    comfortNote: trimStr(profile.comfortNote, FIELD_LIMITS.comfortNote),
  });
}

export async function saveSpaceProfile(
  spaceId: string,
  uid: string,
  profile: UserProfile,
  existsAlready: boolean,
): Promise<void> {
  const path = `spaces/${spaceId}/profile/baseline`;
  const ref = doc(db, 'spaces', spaceId, 'profile', 'baseline');
  const fields = sanitizeProfileFields(profile);
  let exists = existsAlready;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch {
    // Fall back to caller hint if read fails
  }
  try {
    if (exists) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        spaceId,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveSpaceCycle(
  spaceId: string,
  uid: string,
  cycle: Omit<CycleRecord, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean,
): Promise<void> {
  const path = `spaces/${spaceId}/cycles/${cycle.id}`;
  const ref = doc(db, 'spaces', spaceId, 'cycles', cycle.id);
  const fields = cleanPayload({
    startDate: cycle.startDate,
    endDate: validDateOrOmit(cycle.endDate),
    periodLength: clampNum(cycle.periodLength, 1, 25),
    overallFlow: cycle.overallFlow,
    peakPain: clampNum(cycle.peakPain, 0, 10) ?? 0,
    hardestDay: clampNum(cycle.hardestDay, 1, 20),
    ovulationDate: validDateOrOmit(cycle.ovulationDate),
    triggers: clampList(cycle.triggers, FIELD_LIMITS.maxTriggers),
    remedies: clampList(cycle.remedies, FIELD_LIMITS.maxRemedies),
    remedyEffectiveness: clampNum(cycle.remedyEffectiveness, 1, 5),
    notes: trimStr(cycle.notes, FIELD_LIMITS.cycleNotes),
  });
  let exists = isExisting;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch {
    // Fall back to caller hint if read fails
  }
  try {
    if (exists) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        spaceId,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSpaceCycle(spaceId: string, cycleId: string): Promise<void> {
  const path = `spaces/${spaceId}/cycles/${cycleId}`;
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'cycles', cycleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveSpaceDailyLog(
  spaceId: string,
  uid: string,
  log: Omit<DailyLog, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean,
): Promise<void> {
  const path = `spaces/${spaceId}/dailyLogs/${log.dateKey}`;
  const ref = doc(db, 'spaces', spaceId, 'dailyLogs', log.dateKey);
  const fields = cleanPayload({
    flow: log.flow,
    clots: log.clots,
    flowColor: log.flowColor,
    painLevel: clampNum(log.painLevel, 0, 10) ?? 0,
    painLocations: clampList(log.painLocations, FIELD_LIMITS.maxPainLocations),
    symptoms: clampList(log.symptoms, FIELD_LIMITS.maxSymptoms),
    moods: clampList(log.moods, FIELD_LIMITS.maxMoods),
    energy: clampNum(log.energy, 1, 5) ?? 3,
    stress: clampNum(log.stress, 1, 5) ?? 2,
    sleepHours: clampNum(log.sleepHours, 0, 24),
    sleepQuality: clampNum(log.sleepQuality, 1, 5),
    waterMl: clampNum(log.waterMl, 0, 10000),
    exerciseType: trimStr(log.exerciseType, FIELD_LIMITS.exerciseType),
    exerciseMinutes: clampNum(log.exerciseMinutes, 0, 600),
    exerciseIntensity: log.exerciseIntensity,
    caffeineCups: clampNum(log.caffeineCups, 0, 20),
    bbtC: clampNum(log.bbtC, 34, 41),
    bbtTime: validTimeOrOmit(log.bbtTime),
    cervicalMucus: log.cervicalMucus,
    lhTest: log.lhTest,
    ovulationPain: log.ovulationPain,
    intimacy: log.intimacy,
    libido: clampNum(log.libido, 1, 5),
    cravings: clampList(log.cravings, FIELD_LIMITS.maxCravings),
    skin: log.skin,
    digestion: clampList(log.digestion, FIELD_LIMITS.maxDigestion),
    medicationsTaken: clampList(log.medicationsTaken, FIELD_LIMITS.maxMedsTaken),
    notes: trimStr(log.notes, FIELD_LIMITS.dailyNotes),
  });
  let exists = isExisting;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch {
    // Fall back to caller hint if read fails
  }
  try {
    if (exists) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        spaceId,
        ownerId: uid,
        dateKey: log.dateKey,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSpaceDailyLog(spaceId: string, dateKey: string): Promise<void> {
  const path = `spaces/${spaceId}/dailyLogs/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'dailyLogs', dateKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveSpaceMedication(
  spaceId: string,
  uid: string,
  med: Omit<MedicationItem, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean,
): Promise<void> {
  const path = `spaces/${spaceId}/medications/${med.id}`;
  const ref = doc(db, 'spaces', spaceId, 'medications', med.id);
  const fields = cleanPayload({
    name: trimStr(med.name, FIELD_LIMITS.medName) || 'Supplement',
    category: med.category,
    dosage: trimStr(med.dosage, FIELD_LIMITS.medDosage),
    frequency: trimStr(med.frequency, FIELD_LIMITS.medFreq) || 'Daily',
    reminderTime: validTimeOrOmit(med.reminderTime),
    active: Boolean(med.active),
    notes: trimStr(med.notes, FIELD_LIMITS.medNotes),
  });
  try {
    if (isExisting) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        spaceId,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSpaceMedication(spaceId: string, medId: string): Promise<void> {
  const path = `spaces/${spaceId}/medications/${medId}`;
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'medications', medId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveSpaceReminder(
  spaceId: string,
  uid: string,
  rem: Omit<ReminderItem, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean,
): Promise<void> {
  const path = `spaces/${spaceId}/reminders/${rem.id}`;
  const ref = doc(db, 'spaces', spaceId, 'reminders', rem.id);
  const fields = cleanPayload({
    title: trimStr(rem.title, FIELD_LIMITS.reminderTitle) || 'Reminder',
    category: rem.category,
    trigger: rem.trigger,
    offsetDays: clampNum(rem.offsetDays, 0, 14),
    targetPhase: rem.targetPhase,
    timeOfDay: validTimeOrOmit(rem.timeOfDay) || '09:00',
    enabled: Boolean(rem.enabled),
    notes: trimStr(rem.notes, FIELD_LIMITS.reminderNotes),
  });
  try {
    if (isExisting) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        spaceId,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSpaceReminder(spaceId: string, remId: string): Promise<void> {
  const path = `spaces/${spaceId}/reminders/${remId}`;
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'reminders', remId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
