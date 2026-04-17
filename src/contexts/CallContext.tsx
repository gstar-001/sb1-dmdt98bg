import { createContext, useContext, useEffect, useRef, useState, ReactNode, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { createPeerConnection, getUserMedia, stopStream } from '../lib/webrtc';
import { ActiveCall, CallSignal, Profile } from '../types';
import { useAuth } from './AuthContext';

interface CallContextType {
  activeCall: ActiveCall | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  startCall: (peer: Profile, callType: 'audio' | 'video') => Promise<void>;
  acceptCall: (signal: CallSignal) => Promise<void>;
  rejectCall: (signal: CallSignal) => void;
  endCall: () => void;
  incomingCall: CallSignal | null;
}

const CallContext = createContext<CallContextType | null>(null);

export function CallProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallSignal | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const callIdRef = useRef<string | null>(null);
  const subscriptionRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const cleanup = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    stopStream(localStream);
    setLocalStream(null);
    setRemoteStream(null);
    setActiveCall(null);
    setIncomingCall(null);
    callIdRef.current = null;
  }, [localStream]);

  async function sendSignal(
    callerId: string,
    receiverId: string,
    callType: 'audio' | 'video',
    signalType: CallSignal['signal_type'],
    signalData: CallSignal['signal_data']
  ): Promise<string | null> {
    const { data, error } = await supabase
      .from('call_signals')
      .insert({ caller_id: callerId, receiver_id: receiverId, call_type: callType, signal_type: signalType, signal_data: signalData })
      .select('id')
      .single();

    if (error) return null;
    return data?.id ?? null;
  }

  async function startCall(peer: Profile, callType: 'audio' | 'video') {
    if (!user || !profile) return;

    const stream = await getUserMedia(callType === 'video');
    setLocalStream(stream);

    const pc = createPeerConnection();
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      setRemoteStream(event.streams[0]);
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const callId = await sendSignal(user.id, peer.id, callType, 'offer', offer as RTCSessionDescriptionInit);
    callIdRef.current = callId;

    pc.onicecandidate = async (event) => {
      if (event.candidate) {
        await sendSignal(user.id, peer.id, callType, 'ice-candidate', event.candidate.toJSON());
      }
    };

    setActiveCall({
      callId: callId ?? '',
      peerId: peer.id,
      peerProfile: peer,
      callType,
      direction: 'outgoing',
      status: 'ringing',
    });
  }

  async function acceptCall(signal: CallSignal) {
    if (!user || !profile) return;
    setIncomingCall(null);

    const stream = await getUserMedia(signal.call_type === 'video');
    setLocalStream(stream);

    const pc = createPeerConnection();
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      setRemoteStream(event.streams[0]);
    };

    pc.onicecandidate = async (event) => {
      if (event.candidate) {
        await sendSignal(user.id, signal.caller_id, signal.call_type, 'ice-candidate', event.candidate.toJSON());
      }
    };

    await pc.setRemoteDescription(signal.signal_data as RTCSessionDescriptionInit);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    await sendSignal(user.id, signal.caller_id, signal.call_type, 'answer', answer as RTCSessionDescriptionInit);

    const { data: peerData } = await supabase.from('profiles').select('*').eq('id', signal.caller_id).maybeSingle();

    setActiveCall({
      callId: signal.id,
      peerId: signal.caller_id,
      peerProfile: peerData as Profile,
      callType: signal.call_type,
      direction: 'incoming',
      status: 'active',
      startedAt: new Date(),
    });
  }

  function rejectCall(signal: CallSignal) {
    if (!user) return;
    sendSignal(user.id, signal.caller_id, signal.call_type, 'reject', null);
    setIncomingCall(null);
  }

  function endCall() {
    if (!user || !activeCall) return;
    const otherId = activeCall.peerId;
    sendSignal(user.id, otherId, activeCall.callType, 'end', null);
    cleanup();
  }

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`calls:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'call_signals', filter: `receiver_id=eq.${user.id}` },
        async (payload) => {
          const signal = payload.new as CallSignal;

          if (signal.signal_type === 'offer') {
            setIncomingCall(signal);
          } else if (signal.signal_type === 'answer' && pcRef.current) {
            await pcRef.current.setRemoteDescription(signal.signal_data as RTCSessionDescriptionInit);
            setActiveCall((prev) => prev ? { ...prev, status: 'active', startedAt: new Date() } : null);
          } else if (signal.signal_type === 'ice-candidate' && pcRef.current) {
            try {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(signal.signal_data as RTCIceCandidateInit));
            } catch {
              // ignore stale candidates
            }
          } else if (signal.signal_type === 'end' || signal.signal_type === 'reject') {
            cleanup();
          }
        }
      )
      .subscribe();

    subscriptionRef.current = channel;

    return () => {
      channel.unsubscribe();
    };
  }, [user, cleanup]);

  return (
    <CallContext.Provider value={{ activeCall, localStream, remoteStream, startCall, acceptCall, rejectCall, endCall, incomingCall }}>
      {children}
    </CallContext.Provider>
  );
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used within CallProvider');
  return ctx;
}
