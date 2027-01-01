import { CycleRecord, DailyLog, MedicationItem, ReminderItem, UserProfile } from '../types/health';
import { APP_OWNER_NAME, APP_PARTNER_NAME } from './appConfig';

const STORAGE_KEY = 'thuli_health_store_v1';

export interface ThuliStore {
  profile: UserProfile;
  cycles: CycleRecord[];
  dailyLogs: Record<string, DailyLog>;
  medications: MedicationItem[];
  reminders: ReminderItem[];
}

export function createDefaultProfile(): UserProfile {
  return {
    ownerId: 'local-user',
    displayName: APP_PARTNER_NAME,
    preferredTempUnit: 'C',
    preferredWaterUnit: 'L',
    onboardingCompleted: false,
    typicalCycleLength: 28,
    typicalPeriodLength: 5,
    cycleRegularity: 'mostly-regular',
    typicalFlow: 'moderate',
    spottingBetweenPeriods: 'never',
    passesClots: 'small',
    baselinePainLevel: 4,
    typicalPainLocations: [],
    pmsLeadDays: 5,
    baselineSleepHours: 7.5,
    baselineSleepQuality: 3,
    dailyWaterGoalMl: 2200,
    baselineStressLevel: 3,
    exerciseFrequency: '3-4x',
    trackingGoals: [],
    contraceptionMethod: 'None',
    medicalConditions: [],
    ovulationTrackingEnabled: true,
    usualOvulationSigns: [],
    partnerName: APP_OWNER_NAME,
    comfortNote: `Always here for you with warm tea, patience, and zero rush. — ${APP_OWNER_NAME}`,
  };
}

export function loadLocalStore(): ThuliStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        profile: createDefaultProfile(),
        cycles: [],
        dailyLogs: {},
        medications: [],
        reminders: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<ThuliStore>;
    return {
      profile: { ...createDefaultProfile(), ...(parsed.profile || {}) },
      cycles: Array.isArray(parsed.cycles) ? parsed.cycles : [],
      dailyLogs: parsed.dailyLogs && typeof parsed.dailyLogs === 'object' ? parsed.dailyLogs : {},
      medications: Array.isArray(parsed.medications) ? parsed.medications : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
    };
  } catch {
    return {
      profile: createDefaultProfile(),
      cycles: [],
      dailyLogs: {},
      medications: [],
      reminders: [],
    };
  }
}

export function saveLocalStore(store: ThuliStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('Failed to save Thuli data locally:', err);
  }
}

export function clearLocalStore(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
