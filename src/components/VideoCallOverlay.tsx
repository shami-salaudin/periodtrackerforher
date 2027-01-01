import { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Heart,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RefreshCw,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  addIceCandidateDoc,
  CallSession,
  ICE_SERVERS,
  startCallOffer,
  subscribeRemoteCandidates,
  updateCallStatus,
  writeCallAnswer,
} from '../lib/chatService';
import { clearNotificationsByTag } from '../lib/notifications';
import {
  startIncomingRingtone,
  startRingbackTone,
  stopAllRingSounds,
} from '../lib/soundEffects';

interface VideoCallOverlayProps {
  spaceId: string;
  user: User;
  myName: string;
  partnerLabel: string;
  activeCall: CallSession | null;
  outgoingType: 'video' | 'audio' | null;
  onClose: () => void;
}

function describeCallError(err: unknown): string {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const domName =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name?: unknown }).name ?? '')
      : '';

  // Distinguish Firestore signaling errors from browser camera/mic permissions
  const isFirestoreError =
    rawMessage.includes('"operationType"') ||
    /missing or insufficient permissions|permission-denied/i.test(rawMessage);
  if (isFirestoreError) {
    return 'Could not connect to the private call room (account permission issue). Please refresh the page and try again.';
  }

  if (/MediaDevicesUnavailable/i.test(domName) || /MediaDevicesUnavailable/i.test(rawMessage)) {
    return 'Calling is not supported inside this browser view. Open Thuli directly in Chrome or Safari over HTTPS.';
  }

  switch (domName) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Your browser or device is blocking camera/microphone access. Check site permissions (lock icon in the address bar) and device privacy settings.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera or microphone was found on this device.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your camera or microphone is currently being used by another app or tab. Close it and try again.';
    case 'OverconstrainedError':
      return 'Could not open the selected camera. Please try a voice call or switch cameras.';
    case 'SecurityError':
      return 'Calls require a secure HTTPS connection.';
    default:
      return rawMessage
        ? `Could not start call: ${rawMessage}`
        : 'Could not start the call. Please try again.';
  }
}

export function VideoCallOverlay({
  spaceId,
  user,
  myName,
  partnerLabel,
  activeCall,
  outgoingType,
  onClose,
}: VideoCallOverlayProps) {
  const [phase, setPhase] = useState<'idle' | 'ringing' | 'incoming' | 'connecting' | 'connected'>('idle');
  const [callType, setCallType] = useState<'video' | 'audio'>('video');
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [ringSilenced, setRingSilenced] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const unsubCandRef = useRef<(() => void) | null>(null);
  const pendingCandsRef = useRef<RTCIceCandidateInit[]>([]);
  const answeredOfferRef = useRef(false);
  const startedOutgoingRef = useRef(false);
  const roleRef = useRef<'caller' | 'callee' | null>(null);
  const endingRef = useRef(false);
  const sawCurrentActiveRef = useRef(false);

  const cleanupMedia = useCallback(() => {
    unsubCandRef.current?.();
    unsubCandRef.current = null;
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingCandsRef.current = [];
    answeredOfferRef.current = false;
    startedOutgoingRef.current = false;
    roleRef.current = null;
    sawCurrentActiveRef.current = false;
    setMicMuted(false);
    setCamOff(false);
    setElapsed(0);
    setRingSilenced(false);
    stopAllRingSounds();
    clearNotificationsByTag('thuli-call');
  }, []);

  const attachLocalStream = (stream: MediaStream) => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      void localVideoRef.current.play().catch(() => {
        // Autoplay may wait for gesture
      });
    }
  };

  const attachRemoteStream = (stream: MediaStream) => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = stream;
      void remoteVideoRef.current.play().catch(() => {
        // Autoplay may wait for gesture
      });
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = stream;
      void remoteAudioRef.current.play().catch(() => {
        // Autoplay may wait for gesture
      });
    }
  };

  const acquireMedia = useCallback(
    async (type: 'video' | 'audio') => {
      if (!navigator.mediaDevices?.getUserMedia) {
        const err = new Error('MediaDevicesUnavailable');
        err.name = 'MediaDevicesUnavailable';
        throw err;
      }
      if (type === 'audio') {
        return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { facingMode },
        });
      } catch (err) {
        const name =
          typeof err === 'object' && err !== null && 'name' in err
            ? String((err as { name?: unknown }).name ?? '')
            : '';
        // Desktop webcams or older devices can reject facingMode constraints
        if (name === 'OverconstrainedError' || name === 'NotFoundError') {
          return navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        }
        throw err;
      }
    },
    [facingMode],
  );

  const setupPeer = useCallback(
    async (type: 'video' | 'audio', role: 'caller' | 'callee') => {
      roleRef.current = role;
      const stream = await acquireMedia(type);
      localStreamRef.current = stream;
      attachLocalStream(stream);

      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;

      const remote = new MediaStream();
      remoteStreamRef.current = remote;
      attachRemoteStream(remote);

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          remote.addTrack(track);
        });
        attachRemoteStream(remote);
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void addIceCandidateDoc(spaceId, user.uid, role, event.candidate);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setPhase('connected');
        } else if (pc.connectionState === 'failed') {
          setError('Connection failed — try switching Wi-Fi/data and calling again.');
        }
      };

      unsubCandRef.current?.();
      unsubCandRef.current = subscribeRemoteCandidates(
        spaceId,
        role === 'caller' ? 'callee' : 'caller',
        (cand) => {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {
              // Ignore late candidate errors
            });
          } else {
            pendingCandsRef.current.push(cand);
          }
        },
      );

      return pc;
    },
    [acquireMedia, spaceId, user.uid],
  );

  const flushPendingCandidates = async (pc: RTCPeerConnection) => {
    const queue = pendingCandsRef.current;
    pendingCandsRef.current = [];
    for (const c of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // Ignore stale candidates
      }
    }
  };

  // Start outgoing call when requested
  useEffect(() => {
    if (!outgoingType || startedOutgoingRef.current) return;
    startedOutgoingRef.current = true;
    endingRef.current = false;
    sawCurrentActiveRef.current = false;
    setError('');
    setCallType(outgoingType);
    setPhase('ringing');

    const run = async () => {
      let offerCreated = false;
      try {
        const pc = await setupPeer(outgoingType, 'caller');
        await startCallOffer(spaceId, user, myName, outgoingType, pc);
        offerCreated = true;
        sawCurrentActiveRef.current = true;
      } catch (err) {
        setError(describeCallError(err));
        cleanupMedia();
        if (offerCreated) {
          await updateCallStatus(spaceId, 'ended');
        }
      }
    };
    void run();
  }, [outgoingType, spaceId, user, myName, setupPeer, cleanupMedia]);

  // React to incoming call doc changes
  useEffect(() => {
    if (!activeCall) {
      if (!outgoingType) {
        cleanupMedia();
        setPhase('idle');
      }
      return;
    }

    const isMine = activeCall.ownerId === user.uid;

    if (activeCall.status === 'ringing' || activeCall.status === 'connected') {
      if (roleRef.current === 'caller' || roleRef.current === 'callee') {
        sawCurrentActiveRef.current = true;
      }
    }

    if (activeCall.status === 'ended' || activeCall.status === 'declined') {
      if (sawCurrentActiveRef.current || phase === 'incoming') {
        cleanupMedia();
        setPhase('idle');
        onClose();
      }
      return;
    }

    // Incoming ringing call from the other person
    if (!isMine && activeCall.status === 'ringing' && !roleRef.current && !outgoingType) {
      setCallType(activeCall.callType);
      setPhase('incoming');
      return;
    }

    // Caller receives callee answer
    if (
      isMine &&
      roleRef.current === 'caller' &&
      activeCall.answer &&
      pcRef.current &&
      !answeredOfferRef.current
    ) {
      answeredOfferRef.current = true;
      setPhase('connecting');
      pcRef.current
        .setRemoteDescription(new RTCSessionDescription(activeCall.answer))
        .then(() => flushPendingCandidates(pcRef.current!))
        .then(() => setPhase('connected'))
        .catch(() => {
          setError('Could not finish connecting the call.');
        });
    }
  }, [activeCall, user.uid, outgoingType, phase, cleanupMedia, onClose]);

  // Elapsed timer when connected
  useEffect(() => {
    if (phase !== 'connected') return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Play incoming ringtone or caller ringback tone automatically
  useEffect(() => {
    if (phase === 'incoming' && !ringSilenced) {
      return startIncomingRingtone();
    }
    if (phase === 'ringing') {
      return startRingbackTone();
    }
    stopAllRingSounds();
    return undefined;
  }, [phase, ringSilenced]);

  // Ensure video elements stay bound across phase transitions
  useEffect(() => {
    if (localStreamRef.current) attachLocalStream(localStreamRef.current);
    if (remoteStreamRef.current) attachRemoteStream(remoteStreamRef.current);
  }, [phase, callType]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const handleAnswer = async () => {
    if (!activeCall?.offer) return;
    endingRef.current = false;
    setError('');
    setCallType(activeCall.callType);
    setPhase('connecting');
    try {
      const pc = await setupPeer(activeCall.callType, 'callee');
      await writeCallAnswer(spaceId, activeCall.offer, pc);
      sawCurrentActiveRef.current = true;
      await flushPendingCandidates(pc);
      setPhase('connected');
    } catch (err) {
      setError(describeCallError(err));
      cleanupMedia();
      await updateCallStatus(spaceId, 'ended');
    }
  };

  const handleDecline = async () => {
    if (endingRef.current) return;
    endingRef.current = true;
    cleanupMedia();
    setPhase('idle');
    await updateCallStatus(spaceId, 'declined');
    onClose();
  };

  const handleHangup = async () => {
    if (endingRef.current) return;
    endingRef.current = true;
    cleanupMedia();
    setPhase('idle');
    await updateCallStatus(spaceId, 'ended');
    onClose();
  };

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMicMuted(!track.enabled);
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setCamOff(!track.enabled);
  };

  const flipCamera = async () => {
    if (callType !== 'video' || !localStreamRef.current || !pcRef.current) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
      });
      const newTrack = newStream.getVideoTracks()[0];
      const oldTrack = localStreamRef.current.getVideoTracks()[0];
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && newTrack) {
        await sender.replaceTrack(newTrack);
      }
      if (oldTrack) {
        oldTrack.stop();
        localStreamRef.current.removeTrack(oldTrack);
      }
      if (newTrack) {
        localStreamRef.current.addTrack(newTrack);
      }
      attachLocalStream(localStreamRef.current);
      setFacingMode(nextFacing);
      setCamOff(false);
    } catch {
      // Device likely has only one camera
    }
  };

  if (phase === 'idle' && !error) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Compact incoming call modal
  if (phase === 'incoming') {
    return (
      <div className="fixed inset-0 z-50 bg-[#2B2420]/60 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white border border-[#E8DFD5] rounded-3xl p-7 text-center space-y-5 animate-fade-in">
          <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-[#B85D6E]/25 animate-ping" />
            <span className="absolute inset-1.5 rounded-full bg-[#F9EBEF] animate-pulse" />
            <div className="relative w-16 h-16 rounded-full bg-[#B85D6E] text-white flex items-center justify-center">
              {callType === 'video' ? <Video className="w-7 h-7" /> : <Phone className="w-7 h-7" />}
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#964555] font-medium">
              Incoming private {callType === 'video' ? 'video' : 'voice'} call
            </p>
            <h2 className="font-display text-2xl text-[#2B2420]">
              {activeCall?.callerName || partnerLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setRingSilenced((s) => !s)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E8DFD5] bg-[#FAF6F1] text-[11px] font-medium text-[#6B5F56] hover:text-[#2B2420]"
          >
            {ringSilenced ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {ringSilenced ? 'Ring silenced' : 'Silence ring'}
          </button>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleDecline()}
              className="inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#F9EBEF] text-[#964555] text-sm font-medium hover:bg-[#F2DCE3] min-h-[48px]"
            >
              <PhoneOff className="w-4 h-4" />
              Decline
            </button>
            <button
              type="button"
              onClick={() => void handleAnswer()}
              className="inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#4E6E5B] text-white text-sm font-medium hover:bg-[#3E5A49] min-h-[48px]"
            >
              <Phone className="w-4 h-4" />
              Answer
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Fullscreen active / ringing / connecting call UI
  return (
    <div className="fixed inset-0 z-50 bg-[#2B2420] text-white flex flex-col justify-between">
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Top status bar */}
      <div className="relative z-10 px-6 pt-6 pb-4 flex items-center justify-between">
        <div>
          <p className="font-display text-xl flex items-center gap-2">
            {partnerLabel}
            <Heart className="w-4 h-4 fill-[#B85D6E] text-[#B85D6E]" />
          </p>
          <p className="text-xs text-white/75 font-mono-nums mt-0.5">
            {phase === 'ringing'
              ? 'Ringing...'
              : phase === 'connecting'
              ? 'Connecting securely...'
              : phase === 'connected'
              ? formatTimer(elapsed)
              : 'Call ended'}
          </p>
        </div>
      </div>

      {/* Main Media Stage */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden px-4">
        {callType === 'video' ? (
          <>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover rounded-2xl bg-[#1F1A17] ${
                phase === 'connected' ? 'opacity-100' : 'opacity-30'
              }`}
            />
            {phase !== 'connected' && !error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-6">
                <Video className="w-10 h-10 text-[#E9CFD6]" />
                <p className="font-display text-2xl">{partnerLabel}</p>
                <p className="text-xs text-white/70">
                  Waiting for {partnerLabel} to answer...
                </p>
              </div>
            )}
            {/* Self preview PiP */}
            <div className="absolute bottom-4 right-6 w-28 sm:w-36 aspect-[3/4] rounded-2xl overflow-hidden border border-white/25 bg-[#1F1A17]">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${camOff ? 'opacity-0' : 'opacity-100'}`}
              />
              {camOff && (
                <div className="absolute inset-0 flex items-center justify-center text-white/60">
                  <VideoOff className="w-5 h-5" />
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 text-center">
            <div className="w-28 h-28 rounded-full bg-[#B85D6E]/25 border border-[#E9CFD6]/40 flex items-center justify-center">
              <Heart className="w-11 h-11 fill-[#B85D6E] text-[#E9CFD6]" />
            </div>
            <h2 className="font-display text-3xl">{partnerLabel}</h2>
            <p className="text-xs text-white/70">
              {phase === 'connected' ? 'Connected · Voice call' : 'Private voice call...'}
            </p>
          </div>
        )}

        {error && (
          <div className="absolute inset-x-6 bottom-6 p-4 rounded-2xl bg-[#6B2F3B] border border-[#E9CFD6]/40 text-xs text-white text-center space-y-2">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => {
                setError('');
                cleanupMedia();
                setPhase('idle');
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-white text-[#2B2420] font-medium"
            >
              Close
            </button>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 px-6 py-7 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={toggleMic}
          aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
          className={`w-13 h-13 rounded-full flex items-center justify-center transition-colors ${
            micMuted ? 'bg-white text-[#2B2420]' : 'bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        {callType === 'video' && (
          <>
            <button
              type="button"
              onClick={toggleCam}
              aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
              className={`w-13 h-13 rounded-full flex items-center justify-center transition-colors ${
                camOff ? 'bg-white text-[#2B2420]' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => void flipCamera()}
              aria-label="Flip camera"
              className="w-13 h-13 rounded-full flex items-center justify-center bg-white/15 text-white hover:bg-white/25 transition-colors"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => void handleHangup()}
          aria-label="End call"
          className="w-14 h-14 rounded-full flex items-center justify-center bg-[#B85D6E] text-white hover:bg-[#964555] transition-colors"
        >
          <PhoneOff className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
