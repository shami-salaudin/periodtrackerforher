import {
  collection,
  deleteDoc,
  doc,
  getDocs,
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

export const ACTIVE_CALL_ID = 'active';

export const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
      ],
    },
  ],
};

export interface ChatMessage {
  id: string;
  spaceId: string;
  ownerId: string;
  senderEmail: string;
  senderName: string;
  text: string;
  readBy?: string[];
  createdAt?: Timestamp | null;
}

export interface SdpPayload {
  type: 'offer' | 'answer';
  sdp: string;
}

export interface CallSession {
  spaceId: string;
  ownerId: string;
  callerEmail: string;
  callerName: string;
  callType: 'video' | 'audio';
  status: 'ringing' | 'connected' | 'ended' | 'declined';
  offer?: SdpPayload;
  answer?: SdpPayload;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function subscribeMessages(
  spaceId: string,
  onMessages: (msgs: ChatMessage[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = `spaces/${spaceId}/messages`;
  const q = query(collection(db, path), where('spaceId', '==', spaceId), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessage[] = [];
      snap.forEach((d) => {
        items.push({ ...(d.data() as Omit<ChatMessage, 'id'>), id: d.id });
      });
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
        const tb = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
      onMessages(items);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, path);
    },
  );
}

export async function sendChatMessage(
  spaceId: string,
  user: User,
  senderName: string,
  rawText: string,
): Promise<void> {
  const text = rawText.trim().slice(0, 1200);
  if (!text) return;
  const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `spaces/${spaceId}/messages/${id}`;
  try {
    await setDoc(doc(db, 'spaces', spaceId, 'messages', id), {
      spaceId,
      ownerId: user.uid,
      senderEmail: (user.email || '').trim().toLowerCase(),
      senderName: senderName.trim().slice(0, 60) || 'Love',
      text,
      readBy: [user.uid],
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markMessagesRead(
  spaceId: string,
  uid: string,
  messages: ChatMessage[],
): Promise<void> {
  const unread = messages.filter(
    (m) => m.ownerId !== uid && !(m.readBy || []).includes(uid),
  );
  for (const m of unread) {
    try {
      const nextRead = Array.from(new Set([...(m.readBy || []), uid])).slice(0, 2);
      await updateDoc(doc(db, 'spaces', spaceId, 'messages', m.id), {
        readBy: nextRead,
      });
    } catch {
      // Ignore individual read-receipt failures silently
    }
  }
}

export async function deleteChatMessage(spaceId: string, messageId: string): Promise<void> {
  const path = `spaces/${spaceId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'messages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeActiveCall(
  spaceId: string,
  onCall: (call: CallSession | null) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = `spaces/${spaceId}/calls/${ACTIVE_CALL_ID}`;
  return onSnapshot(
    doc(db, 'spaces', spaceId, 'calls', ACTIVE_CALL_ID),
    (snap) => {
      onCall(snap.exists() ? (snap.data() as CallSession) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    },
  );
}

async function clearSubcollection(spaceId: string, sub: 'callerCandidates' | 'calleeCandidates') {
  const path = `spaces/${spaceId}/calls/${ACTIVE_CALL_ID}/${sub}`;
  try {
    const q = query(collection(db, path), where('spaceId', '==', spaceId), limit(100));
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch {
    // Non-fatal cleanup
  }
}

export async function addIceCandidateDoc(
  spaceId: string,
  uid: string,
  role: 'caller' | 'callee',
  candidate: RTCIceCandidate,
): Promise<void> {
  const sub = role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
  const id = `cand-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const payload: Record<string, unknown> = {
    spaceId,
    ownerId: uid,
    candidate: candidate.candidate.slice(0, 1000),
    createdAt: serverTimestamp(),
  };
  if (typeof candidate.sdpMid === 'string' && candidate.sdpMid.length <= 32) {
    payload.sdpMid = candidate.sdpMid;
  }
  if (typeof candidate.sdpMLineIndex === 'number' && candidate.sdpMLineIndex >= 0 && candidate.sdpMLineIndex <= 20) {
    payload.sdpMLineIndex = candidate.sdpMLineIndex;
  }
  try {
    await setDoc(doc(db, 'spaces', spaceId, 'calls', ACTIVE_CALL_ID, sub, id), payload);
  } catch {
    // Non-fatal candidate drop
  }
}

export async function startCallOffer(
  spaceId: string,
  user: User,
  callerName: string,
  callType: 'video' | 'audio',
  pc: RTCPeerConnection,
): Promise<void> {
  await Promise.all([
    clearSubcollection(spaceId, 'callerCandidates'),
    clearSubcollection(spaceId, 'calleeCandidates'),
  ]);

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const path = `spaces/${spaceId}/calls/${ACTIVE_CALL_ID}`;
  try {
    await setDoc(doc(db, 'spaces', spaceId, 'calls', ACTIVE_CALL_ID), {
      spaceId,
      ownerId: user.uid,
      callerEmail: (user.email || '').trim().toLowerCase(),
      callerName: callerName.trim().slice(0, 60) || 'Partner',
      callType,
      status: 'ringing',
      offer: {
        type: 'offer',
        sdp: (offer.sdp || '').slice(0, 25000),
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function writeCallAnswer(
  spaceId: string,
  offer: SdpPayload,
  pc: RTCPeerConnection,
): Promise<void> {
  await pc.setRemoteDescription(new RTCSessionDescription(offer));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  const path = `spaces/${spaceId}/calls/${ACTIVE_CALL_ID}`;
  try {
    await updateDoc(doc(db, 'spaces', spaceId, 'calls', ACTIVE_CALL_ID), {
      status: 'connected',
      answer: {
        type: 'answer',
        sdp: (answer.sdp || '').slice(0, 25000),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeRemoteCandidates(
  spaceId: string,
  remoteRole: 'caller' | 'callee',
  onCandidate: (cand: RTCIceCandidateInit) => void,
): () => void {
  const sub = remoteRole === 'caller' ? 'callerCandidates' : 'calleeCandidates';
  const path = `spaces/${spaceId}/calls/${ACTIVE_CALL_ID}/${sub}`;
  const q = query(collection(db, path), where('spaceId', '==', spaceId), limit(100));
  const seen = new Set<string>();
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added' || seen.has(change.doc.id)) return;
        seen.add(change.doc.id);
        const data = change.doc.data();
        if (typeof data.candidate === 'string') {
          onCandidate({
            candidate: data.candidate,
            sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : undefined,
            sdpMLineIndex: typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : undefined,
          });
        }
      });
    },
    () => {
      // Ignore transient listener errors during hangup
    },
  );
}

export async function updateCallStatus(
  spaceId: string,
  status: 'ended' | 'declined',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'spaces', spaceId, 'calls', ACTIVE_CALL_ID), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if call doc was already removed
  }
  await Promise.all([
    clearSubcollection(spaceId, 'callerCandidates'),
    clearSubcollection(spaceId, 'calleeCandidates'),
  ]);
}
