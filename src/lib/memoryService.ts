import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface CareSignal {
  id: string;
  spaceId: string;
  ownerId: string;
  senderName: string;
  signalKey: string;
  label: string;
  acknowledged: boolean;
  createdAt?: Timestamp | null;
}

export interface MemoryItem {
  id: string;
  spaceId: string;
  ownerId: string;
  authorName: string;
  kind: 'photo' | 'note' | 'milestone';
  title: string;
  body?: string;
  memoryDate: string; // YYYY-MM-DD
  mediaData?: string;
  pinned?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CountdownItem {
  id: string;
  spaceId: string;
  ownerId: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
  emoji?: string;
  createdAt?: Timestamp | null;
}

export const CARE_SIGNAL_OPTIONS = [
  { key: 'cramps', label: 'Bad cramps right now — could use extra care', short: 'Bad cramps' },
  { key: 'snacks', label: 'Craving something warm & sweet', short: 'Need snacks' },
  { key: 'hug', label: 'Really need a hug & gentle words', short: 'Need a hug' },
  { key: 'call', label: 'Can we talk tonight?', short: 'Call tonight' },
  { key: 'quiet', label: 'Taking quiet rest time today', short: 'Quiet rest' },
] as const;

export function subscribeCareSignals(
  spaceId: string,
  onUpdate: (signals: CareSignal[]) => void,
): () => void {
  const path = `spaces/${spaceId}/careSignals`;
  const q = query(collection(db, path), where('spaceId', '==', spaceId), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: CareSignal[] = [];
      snap.forEach((d) => items.push({ ...(d.data() as Omit<CareSignal, 'id'>), id: d.id }));
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onUpdate(items);
    },
    () => {
      // Ignore transient listener errors
    },
  );
}

export async function sendCareSignal(
  spaceId: string,
  user: User,
  senderName: string,
  signalKey: string,
  label: string,
): Promise<void> {
  const id = `sig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `spaces/${spaceId}/careSignals/${id}`;
  try {
    await setDoc(doc(db, 'spaces', spaceId, 'careSignals', id), {
      spaceId,
      ownerId: user.uid,
      senderName: senderName.slice(0, 60) || 'Love',
      signalKey: signalKey.slice(0, 40),
      label: label.slice(0, 120),
      acknowledged: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function acknowledgeCareSignal(spaceId: string, signalId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'spaces', spaceId, 'careSignals', signalId), {
      acknowledged: true,
    });
  } catch {
    // Ignore non-fatal ack error
  }
}

export function subscribeMemories(
  spaceId: string,
  onUpdate: (items: MemoryItem[]) => void,
): () => void {
  const path = `spaces/${spaceId}/memories`;
  const q = query(collection(db, path), where('spaceId', '==', spaceId), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: MemoryItem[] = [];
      snap.forEach((d) => items.push({ ...(d.data() as Omit<MemoryItem, 'id'>), id: d.id }));
      items.sort((a, b) => {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
        return b.memoryDate.localeCompare(a.memoryDate);
      });
      onUpdate(items);
    },
    () => {
      // Ignore transient listener errors
    },
  );
}

export async function addMemory(
  spaceId: string,
  user: User,
  authorName: string,
  input: {
    kind: 'photo' | 'note' | 'milestone';
    title: string;
    body?: string;
    memoryDate: string;
    mediaData?: string;
    pinned?: boolean;
  },
): Promise<void> {
  const id = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `spaces/${spaceId}/memories/${id}`;
  const payload: Record<string, unknown> = {
    spaceId,
    ownerId: user.uid,
    authorName: authorName.slice(0, 60) || 'Love',
    kind: input.kind,
    title: input.title.trim().slice(0, 120),
    memoryDate: input.memoryDate,
    pinned: Boolean(input.pinned),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.body?.trim()) payload.body = input.body.trim().slice(0, 1200);
  if (input.mediaData && input.mediaData.length <= 360000) payload.mediaData = input.mediaData;
  try {
    await setDoc(doc(db, 'spaces', spaceId, 'memories', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleMemoryPinned(spaceId: string, item: MemoryItem): Promise<void> {
  try {
    await updateDoc(doc(db, 'spaces', spaceId, 'memories', item.id), {
      pinned: !item.pinned,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal toggle
  }
}

export async function updateMemoryFields(
  spaceId: string,
  id: string,
  fields: { title?: string; body?: string; memoryDate?: string; pinned?: boolean },
): Promise<void> {
  const path = `spaces/${spaceId}/memories/${id}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.title !== undefined) payload.title = fields.title.trim().slice(0, 120);
  if (fields.body !== undefined) payload.body = fields.body.trim().slice(0, 1200);
  if (fields.memoryDate !== undefined) payload.memoryDate = fields.memoryDate;
  if (fields.pinned !== undefined) payload.pinned = fields.pinned;
  try {
    await updateDoc(doc(db, 'spaces', spaceId, 'memories', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMemory(spaceId: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'memories', id));
  } catch {
    // Ignore delete failure
  }
}

export function subscribeCountdowns(
  spaceId: string,
  onUpdate: (items: CountdownItem[]) => void,
): () => void {
  const path = `spaces/${spaceId}/countdowns`;
  const q = query(collection(db, path), where('spaceId', '==', spaceId), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: CountdownItem[] = [];
      snap.forEach((d) => items.push({ ...(d.data() as Omit<CountdownItem, 'id'>), id: d.id }));
      items.sort((a, b) => a.targetDate.localeCompare(b.targetDate));
      onUpdate(items);
    },
    () => {
      // Ignore transient listener errors
    },
  );
}

export async function addCountdown(
  spaceId: string,
  user: User,
  title: string,
  targetDate: string,
  emoji?: string,
): Promise<void> {
  const id = `cd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `spaces/${spaceId}/countdowns/${id}`;
  const payload: Record<string, unknown> = {
    spaceId,
    ownerId: user.uid,
    title: title.trim().slice(0, 100),
    targetDate,
    createdAt: serverTimestamp(),
  };
  if (emoji?.trim()) payload.emoji = emoji.trim().slice(0, 12);
  try {
    await setDoc(doc(db, 'spaces', spaceId, 'countdowns', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCountdown(spaceId: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'countdowns', id));
  } catch {
    // Ignore delete failure
  }
}
