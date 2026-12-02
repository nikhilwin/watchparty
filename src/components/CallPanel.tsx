'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Phone,
  PhoneOff,
  User,
  Users,
  AlertCircle,
  Volume2
} from 'lucide-react';
import { RoomParticipant } from '@/types';

interface CallPanelProps {
  socket: Socket | null;
  roomId: string;
  usersCount: number;
  participants: RoomParticipant[];
  userName: string;
}

interface RemotePeer {
  peerId: string;
  peerName: string;
  stream: MediaStream | null;
  isAudioMuted: boolean;
  isVideoOff: boolean;
}

interface RemoteAudioPlayerProps {
  peerId: string;
  stream: MediaStream;
  audioElementsRef: React.MutableRefObject<Map<string, HTMLAudioElement>>;
  onPlaybackBlocked: (peerId: string, blocked: boolean) => void;
}

function RemoteAudioPlayer({
  peerId,
  stream,
  audioElementsRef,
  onPlaybackBlocked,
}: RemoteAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audioElementsRef.current.set(peerId, audio);
    audio.srcObject = stream;
    let active = true;
    audio.play()
      .then(() => {
        if (active) onPlaybackBlocked(peerId, false);
      })
      .catch(() => {
        if (active) onPlaybackBlocked(peerId, true);
      });

    return () => {
      active = false;
      audioElementsRef.current.delete(peerId);
      audio.pause();
      audio.srcObject = null;
    };
  }, [audioElementsRef, onPlaybackBlocked, peerId, stream]);

  return <audio ref={audioRef} autoPlay className="hidden" />;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export default function CallPanel({
  socket,
  roomId,
  usersCount,
  participants,
  userName,
}: CallPanelProps) {
  const [inCall, setInCall] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callStatus, setCallStatus] = useState<string>('Voice & Cam Ready');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [blockedRemoteAudioPeers, setBlockedRemoteAudioPeers] = useState<Set<string>>(new Set());

  // Map of remote peers in the call: peerId => RemotePeer
  const [remotePeers, setRemotePeers] = useState<Map<string, RemotePeer>>(new Map());

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const iceServersRef = useRef<RTCIceServer[]>(RTC_CONFIG.iceServers || []);
  const turnAvailableRef = useRef(false);
  const callJoinedRef = useRef(false);
  // Store RTCPeerConnection per remote peer
  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
  // Store ICE candidates queued before remote description
  const iceCandidatesQueue = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const handleRemoteAudioPlayback = useCallback((peerId: string, blocked: boolean) => {
    setBlockedRemoteAudioPeers((prev) => {
      if (prev.has(peerId) === blocked) return prev;
      const next = new Set(prev);
      if (blocked) {
        next.add(peerId);
      } else {
        next.delete(peerId);
      }
      return next;
    });
  }, []);

  const enableRemoteAudio = useCallback(async () => {
    const blockedPeers = new Set<string>();
    await Promise.all(
      Array.from(remoteAudioElementsRef.current.entries()).map(async ([peerId, audio]) => {
        try {
          await audio.play();
        } catch {
          blockedPeers.add(peerId);
        }
      })
    );
    setBlockedRemoteAudioPeers(blockedPeers);
  }, []);

  // Clean up call
  const endCall = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    peerConnections.current.forEach((pc) => pc.close());
    peerConnections.current.clear();
    iceCandidatesQueue.current.clear();
    iceServersRef.current = RTC_CONFIG.iceServers || [];
    remoteAudioElementsRef.current.forEach((audio) => {
      audio.pause();
      audio.srcObject = null;
    });
    remoteAudioElementsRef.current.clear();

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }

    setRemotePeers(new Map());
    setBlockedRemoteAudioPeers(new Set());
    setInCall(false);
    setIsAudioMuted(false);
    setIsVideoOff(false);
    setCallStatus('Call ended');

    if (socket && callJoinedRef.current) {
      socket.emit('call-leave', { roomId });
    }
    callJoinedRef.current = false;
  }, [socket, roomId]);

  useEffect(() => {
    const video = localVideoRef.current;
    if (!video || !localStreamRef.current) return;
    video.srcObject = localStreamRef.current;
    void video.play().catch((err) => {
      console.error('Unable to play the local camera preview:', err);
    });
  }, [inCall, isVideoOff]);

  // Create an RTCPeerConnection for a specific remote peer
  const getOrCreatePeerConnection = useCallback(
    (peerId: string, peerName?: string) => {
      let pc = peerConnections.current.get(peerId);
      if (pc && pc.signalingState !== 'closed') return pc;

      pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
      peerConnections.current.set(peerId, pc);

      // Add local stream tracks to this peer connection
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc!.addTrack(track, localStreamRef.current!);
        });
      }

      // Handle receiving remote track
      pc.ontrack = (event) => {
        const stream = event.streams[0];
        setRemotePeers((prev) => {
          const next = new Map(prev);
          const existing = next.get(peerId);
          next.set(peerId, {
            peerId,
            peerName: peerName || existing?.peerName || 'Viewer',
            stream,
            isAudioMuted: existing?.isAudioMuted || false,
            isVideoOff: existing?.isVideoOff || false,
          });
          return next;
        });
      };

      // Send local ICE candidates to this specific peer
      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('webrtc-ice-candidate', {
            roomId,
            targetId: peerId,
            candidate: event.candidate,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc!.connectionState === 'connected') {
          setCallStatus('Secure media connected');
        } else if (pc!.connectionState === 'disconnected') {
          setCallStatus('Reconnecting to a participant...');
        } else if (pc!.connectionState === 'failed') {
          setCallStatus(
            turnAvailableRef.current
              ? 'Connection failed. Check the TURN server and network.'
              : 'Connection failed. Configure TURN for restrictive networks.'
          );
          pc!.close();
          peerConnections.current.delete(peerId);
          setRemotePeers((prev) => {
            const next = new Map(prev);
            next.delete(peerId);
            return next;
          });
        }
      };

      return pc;
    },
    [socket, roomId]
  );

  // Start Call
  const startCall = async () => {
    setErrorMsg(null);
    setCallStatus('Starting camera & mic...');
    if (!socket?.connected) {
      setErrorMsg('The call server is not connected. Please try again in a moment.');
      setCallStatus('Call server unavailable');
      return;
    }

    try {
      let stream: MediaStream;
      let cameraOff = false;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      } catch (err) {
        console.warn('Video not available, falling back to audio only', err);
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        });
        cameraOff = true;
        setIsVideoOff(true);
      }

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      setInCall(true);
      setCallStatus('In call');

      socket.emit('call-join', { roomId });
      callJoinedRef.current = true;
      socket.emit('call-state', {
        roomId,
        inCall: true,
        isAudioMuted: false,
        isVideoOff: cameraOff,
      });
    } catch (err) {
      console.error('Call failed:', err);
      endCall();
      setErrorMsg('Microphone or camera access failed. Check browser permissions and try again.');
      setCallStatus('Permissions required');
    }
  };

  // Toggle Microphone
  const toggleAudio = () => {
    if (!localStreamRef.current) return;
    const audioTrack = localStreamRef.current.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      const muted = !audioTrack.enabled;
      setIsAudioMuted(muted);
      socket?.emit('call-state', {
        roomId,
        inCall,
        isAudioMuted: muted,
        isVideoOff,
      });
    }
  };

  // Toggle Camera
  const toggleVideo = () => {
    if (!localStreamRef.current) return;
    const videoTrack = localStreamRef.current.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      const off = !videoTrack.enabled;
      setIsVideoOff(off);
      socket?.emit('call-state', {
        roomId,
        inCall,
        isAudioMuted,
        isVideoOff: off,
      });
    }
  };

  // Socket Signaling Listeners
  useEffect(() => {
    if (!socket) return;

    const handleIceServers = ({
      iceServers,
      turnAvailable,
    }: {
      iceServers?: RTCIceServer[];
      turnAvailable?: boolean;
    }) => {
      if (Array.isArray(iceServers) && iceServers.length > 0) {
        iceServersRef.current = iceServers;
      }
      turnAvailableRef.current = turnAvailable === true;
    };

    // A new peer joined the voice/video call -> send them an offer
    const handlePeerCallJoined = async ({ peerId, peerName }: { peerId: string; peerName: string }) => {
      if (!localStreamRef.current) return;
      const pc = getOrCreatePeerConnection(peerId, peerName);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc-offer', {
          roomId,
          targetId: peerId,
          sdp: offer,
        });
      } catch (err) {
        console.error('Failed to create offer for new call member:', err);
      }
    };

    // Received an Offer from another peer
    const handleOffer = async ({
      sdp,
      senderId,
      senderName,
    }: {
      sdp: RTCSessionDescriptionInit;
      senderId: string;
      senderName: string;
    }) => {
      try {
        if (!localStreamRef.current || sdp.type !== 'offer') return;

        const pc = getOrCreatePeerConnection(senderId, senderName);
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));

        // Process any queued ICE candidates for this peer
        const queue = iceCandidatesQueue.current.get(senderId) || [];
        while (queue.length > 0) {
          const cand = queue.shift();
          if (cand) await pc.addIceCandidate(new RTCIceCandidate(cand));
        }

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit('webrtc-answer', {
          roomId,
          targetId: senderId,
          sdp: answer,
        });
      } catch (err) {
        console.error('Error handling WebRTC offer:', err);
      }
    };

    // Received Answer from a peer
    const handleAnswer = async ({
      sdp,
      senderId,
    }: {
      sdp: RTCSessionDescriptionInit;
      senderId: string;
    }) => {
      try {
        const pc = peerConnections.current.get(senderId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          const queue = iceCandidatesQueue.current.get(senderId) || [];
          while (queue.length > 0) {
            const cand = queue.shift();
            if (cand) await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
        }
      } catch (err) {
        console.error('Error handling WebRTC answer:', err);
      }
    };

    // Received ICE Candidate
    const handleIceCandidate = async ({
      candidate,
      senderId,
    }: {
      candidate: RTCIceCandidateInit;
      senderId: string;
    }) => {
      try {
        const pc = peerConnections.current.get(senderId);
        if (pc && pc.remoteDescription && pc.remoteDescription.type) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } else {
          const queue = iceCandidatesQueue.current.get(senderId) || [];
          queue.push(candidate);
          iceCandidatesQueue.current.set(senderId, queue);
        }
      } catch (err) {
        console.error('Error adding ICE candidate:', err);
      }
    };

    // Remote peer call state changed
    const handlePeerCallState = ({
      peerId,
      inCall: peerActive,
      isAudioMuted: pMuted,
      isVideoOff: pVOff,
    }: {
      peerId: string;
      inCall: boolean;
      isAudioMuted: boolean;
      isVideoOff: boolean;
    }) => {
      setRemotePeers((prev) => {
        const next = new Map(prev);
        const existing = next.get(peerId);
        if (!peerActive) {
          next.delete(peerId);
        } else {
          next.set(peerId, {
            peerId,
            peerName: existing?.peerName || 'Viewer',
            stream: existing?.stream || null,
            isAudioMuted: pMuted,
            isVideoOff: pVOff,
          });
        }
        return next;
      });
    };

    // Peer left call
    const handlePeerCallLeft = ({ peerId }: { peerId: string }) => {
      const pc = peerConnections.current.get(peerId);
      if (pc) {
        pc.close();
        peerConnections.current.delete(peerId);
      }
      iceCandidatesQueue.current.delete(peerId);
      setRemotePeers((prev) => {
        const next = new Map(prev);
        next.delete(peerId);
        return next;
      });
    };

    socket.on('peer-call-joined', handlePeerCallJoined);
    socket.on('call-ice-servers', handleIceServers);
    socket.on('webrtc-offer', handleOffer);
    socket.on('webrtc-answer', handleAnswer);
    socket.on('webrtc-ice-candidate', handleIceCandidate);
    socket.on('peer-call-state', handlePeerCallState);
    socket.on('peer-call-left', handlePeerCallLeft);
    socket.on('peer-left', handlePeerCallLeft);

    return () => {
      socket.off('peer-call-joined', handlePeerCallJoined);
      socket.off('call-ice-servers', handleIceServers);
      socket.off('webrtc-offer', handleOffer);
      socket.off('webrtc-answer', handleAnswer);
      socket.off('webrtc-ice-candidate', handleIceCandidate);
      socket.off('peer-call-state', handlePeerCallState);
      socket.off('peer-call-left', handlePeerCallLeft);
      socket.off('peer-left', handlePeerCallLeft);
    };
  }, [socket, roomId, getOrCreatePeerConnection]);

  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      peerConnections.current.forEach((pc) => pc.close());
      remoteAudioElementsRef.current.forEach((audio) => {
        audio.pause();
        audio.srcObject = null;
      });
      remoteAudioElementsRef.current.clear();
    };
  }, []);

  const remotePeerList = Array.from(remotePeers.values());
  const videoTileCount = remotePeerList.length + (inCall ? 1 : 0);

  return (
    <div className="w-full cinema-card rounded-2xl p-4 border border-slate-800 flex flex-col gap-3">
      {/* Panel Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Video className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-white">Group Voice & Video</h3>
            <p className="text-[10px] text-slate-400">
              {inCall ? callStatus : 'Peer-to-peer · encrypted media'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-800">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              inCall ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
            }`}
          />
          <span className="text-slate-300">
            {inCall ? `${remotePeerList.length + 1} in call` : 'Call Off'}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {blockedRemoteAudioPeers.size > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span>Your browser blocked incoming call audio.</span>
          <button
            type="button"
            onClick={enableRemoteAudio}
            className="shrink-0 rounded-lg bg-amber-500/20 px-2.5 py-1.5 font-semibold hover:bg-amber-500/30 flex items-center gap-1.5"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Enable audio
          </button>
        </div>
      )}

      {/* Video Screens Grid */}
      <div className="relative w-full min-h-[180px] rounded-xl overflow-hidden bg-slate-950 border border-slate-800 p-2">
        {remotePeerList.length === 0 && !inCall ? (
          <div className="h-full min-h-[170px] flex flex-col items-center justify-center text-center p-4 space-y-2">
            <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
              <Users className="w-6 h-6" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-300">
                {inCall ? 'Waiting for friends to join call' : 'Group Call Inactive'}
              </p>
              <p className="text-[10px] text-slate-500">
                {inCall
                  ? 'Your camera and microphone are live! Others in the room can join anytime.'
                  : 'Start call to talk and see everyone watching with you.'}
              </p>
            </div>
          </div>
        ) : (
          <div
            className={`grid gap-2 w-full h-full ${
              videoTileCount === 1
                ? 'grid-cols-1'
                : videoTileCount === 2
                ? 'grid-cols-2'
                : 'grid-cols-2 sm:grid-cols-3'
            }`}
          >
            {inCall && (
              <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-900 border border-indigo-500/40 flex items-center justify-center">
                {isVideoOff ? (
                  <div className="flex flex-col items-center justify-center text-center space-y-1">
                    <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400">
                      <User className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] text-slate-400">Camera Off</span>
                  </div>
                ) : (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover mirror-video"
                  />
                )}
                <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between text-[10px] px-1.5 py-0.5 rounded bg-black/70 text-slate-200">
                  <span className="font-medium">You</span>
                  {isAudioMuted && <MicOff className="w-3 h-3 text-rose-400 shrink-0" />}
                </div>
              </div>
            )}
            {remotePeerList.map((peer) => (
              <div
                key={peer.peerId}
                className="relative aspect-video rounded-lg overflow-hidden bg-slate-900 border border-slate-800 flex items-center justify-center"
              >
                {peer.stream && !peer.isVideoOff ? (
                  <video
                    autoPlay
                    playsInline
                    muted
                    ref={(el) => {
                      if (el && peer.stream) el.srcObject = peer.stream;
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-center space-y-1">
                    <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400">
                      <User className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {peer.isVideoOff ? 'Cam Off' : 'Connecting...'}
                    </span>
                  </div>
                )}

                {/* Peer Name and Mute Badge */}
                <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between text-[10px] px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-sm text-slate-200">
                  <span className="truncate max-w-[100px] font-medium">{peer.peerName}</span>
                  {peer.isAudioMuted && <MicOff className="w-3 h-3 text-rose-400 shrink-0" />}
                </div>
                {peer.stream && peer.stream.getAudioTracks().length > 0 && (
                  <RemoteAudioPlayer
                    peerId={peer.peerId}
                    stream={peer.stream}
                    audioElementsRef={remoteAudioElementsRef}
                    onPlaybackBlocked={handleRemoteAudioPlayback}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Call Controls Bar */}
      <div className="flex items-center justify-center gap-3 pt-1">
        {!inCall ? (
          <button
            onClick={startCall}
            className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all hover:scale-[1.02]"
          >
            <Phone className="w-4 h-4" />
            <span>Join Group Voice & Cam</span>
          </button>
        ) : (
          <>
            {/* Toggle Mic */}
            <button
              onClick={toggleAudio}
              className={`p-2.5 rounded-xl text-white transition-all ${
                isAudioMuted
                  ? 'bg-rose-600 hover:bg-rose-500 shadow-md shadow-rose-600/30'
                  : 'bg-slate-800 hover:bg-slate-700 border border-slate-700'
              }`}
              title={isAudioMuted ? 'Unmute Microphone' : 'Mute Microphone'}
            >
              {isAudioMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-emerald-400" />}
            </button>

            {/* Toggle Cam */}
            <button
              onClick={toggleVideo}
              className={`p-2.5 rounded-xl text-white transition-all ${
                isVideoOff
                  ? 'bg-rose-600 hover:bg-rose-500 shadow-md shadow-rose-600/30'
                  : 'bg-slate-800 hover:bg-slate-700 border border-slate-700'
              }`}
              title={isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
            >
              {isVideoOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4 text-indigo-400" />}
            </button>

            {/* End Call */}
            <button
              onClick={endCall}
              className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-rose-600/25 transition-all"
              title="Leave Group Call"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Leave Call</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
