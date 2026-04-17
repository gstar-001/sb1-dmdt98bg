import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, X } from 'lucide-react';
import { useCall } from '../../contexts/CallContext';

export default function CallModal() {
  const { activeCall, incomingCall, localStream, remoteStream, acceptCall, rejectCall, endCall } = useCall();
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (localStream && localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteStream && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  useEffect(() => {
    if (activeCall?.status !== 'active' || !activeCall.startedAt) return;
    const start = activeCall.startedAt.getTime();
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeCall?.status, activeCall?.startedAt]);

  function toggleMute() {
    if (!localStream) return;
    localStream.getAudioTracks().forEach((t) => { t.enabled = !t.enabled; });
    setMuted((m) => !m);
  }

  function toggleVideo() {
    if (!localStream) return;
    localStream.getVideoTracks().forEach((t) => { t.enabled = !t.enabled; });
    setVideoOff((v) => !v);
  }

  function formatElapsed(secs: number): string {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  if (incomingCall && !activeCall) {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center pb-12 px-4 bg-black/70 backdrop-blur-sm">
        <div className="w-full max-w-sm bg-[#0d0d0f] border border-[#1e1e22] rounded-3xl p-6 shadow-2xl animate-slide-up">
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#00c9a7] to-[#007acc] flex items-center justify-center text-white text-xl font-bold mb-4 animate-pulse">
              {(incomingCall.caller_id ?? '??').slice(0, 2).toUpperCase()}
            </div>
            <p className="text-[#8888a0] text-sm mb-1">Incoming {incomingCall.call_type} call</p>
            <p className="text-white text-lg font-semibold">Unknown Caller</p>
          </div>

          <div className="flex items-center justify-center gap-8">
            <button
              onClick={() => rejectCall(incomingCall)}
              className="w-14 h-14 rounded-full bg-red-500 flex items-center justify-center hover:bg-red-400 transition-colors shadow-lg shadow-red-500/20"
            >
              <PhoneOff className="w-6 h-6 text-white" />
            </button>
            <button
              onClick={() => acceptCall(incomingCall)}
              className="w-14 h-14 rounded-full bg-[#00c9a7] flex items-center justify-center hover:bg-[#00b896] transition-colors shadow-lg shadow-[#00c9a7]/20"
            >
              <Phone className="w-6 h-6 text-white" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeCall) return null;

  const isVideo = activeCall.callType === 'video';

  return (
    <div className="fixed inset-0 z-50 bg-[#050507] flex flex-col">
      {isVideo ? (
        <div className="flex-1 relative">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="absolute bottom-4 right-4 w-28 h-40 object-cover rounded-2xl border-2 border-white/20 shadow-xl"
            style={{ display: videoOff ? 'none' : 'block' }}
          />
          {videoOff && (
            <div className="absolute bottom-4 right-4 w-28 h-40 rounded-2xl border-2 border-[#1e1e22] bg-[#141416] flex items-center justify-center">
              <VideoOff className="w-6 h-6 text-[#5a5a6a]" />
            </div>
          )}
          {activeCall.status === 'ringing' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#050507]">
              <div className="text-center">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#00c9a7] to-[#007acc] flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4 animate-pulse">
                  {activeCall.peerProfile?.display_name.slice(0, 2).toUpperCase()}
                </div>
                <p className="text-white text-lg font-semibold">{activeCall.peerProfile?.display_name}</p>
                <p className="text-[#8888a0] text-sm mt-1">Calling...</p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#00c9a7] to-[#007acc] flex items-center justify-center text-white text-3xl font-bold mb-6 shadow-2xl shadow-[#00c9a7]/20">
            {activeCall.peerProfile?.display_name.slice(0, 2).toUpperCase()}
          </div>
          <p className="text-white text-xl font-semibold mb-2">{activeCall.peerProfile?.display_name}</p>
          <p className="text-[#8888a0] text-sm font-mono">
            {activeCall.status === 'ringing' ? 'Calling...' :
             activeCall.status === 'connecting' ? 'Connecting...' :
             formatElapsed(elapsed)}
          </p>
          <audio ref={remoteVideoRef as React.RefObject<HTMLAudioElement>} autoPlay />
        </div>
      )}

      <div className="flex items-center justify-center gap-4 p-8 bg-gradient-to-t from-black/80 to-transparent">
        <button
          onClick={toggleMute}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
            muted ? 'bg-red-500/20 border border-red-500/50' : 'bg-white/10 border border-white/10'
          }`}
        >
          {muted ? <MicOff className="w-5 h-5 text-red-400" /> : <Mic className="w-5 h-5 text-white" />}
        </button>

        {isVideo && (
          <button
            onClick={toggleVideo}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
              videoOff ? 'bg-red-500/20 border border-red-500/50' : 'bg-white/10 border border-white/10'
            }`}
          >
            {videoOff ? <VideoOff className="w-5 h-5 text-red-400" /> : <Video className="w-5 h-5 text-white" />}
          </button>
        )}

        <button
          onClick={endCall}
          className="w-14 h-14 rounded-full bg-red-500 flex items-center justify-center hover:bg-red-400 transition-colors shadow-lg shadow-red-500/20"
        >
          <X className="w-6 h-6 text-white" />
        </button>
      </div>
    </div>
  );
}
