'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import io, { Socket } from 'socket.io-client';
import Header from '@/components/Header';
import VideoPlayer from '@/components/VideoPlayer';
import CallPanel from '@/components/CallPanel';
import ChatPanel from '@/components/ChatPanel';
import VideoSelectorModal from '@/components/VideoSelectorModal';
import AuthorizedNotice from '@/components/AuthorizedNotice';
import { DEFAULT_VIDEO } from '@/lib/sampleVideos';
import { ChatMessage, VideoState, RoomParticipant } from '@/types';
import {
  Users,
  Copy,
  Check,
  Home,
  MessageSquare,
  Video,
  Share2,
  Sparkles,
  Info,
  AlertTriangle
} from 'lucide-react';

function RoomContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawRoomId = (params?.id as string) || '';
  const roomId = rawRoomId.toLowerCase();

  const [socket, setSocket] = useState<Socket | null>(null);
  const [userName, setUserName] = useState<string>('Viewer');
  const [usersCount, setUsersCount] = useState<number>(1);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [connectionWarning, setConnectionWarning] = useState(false);

  // Video State
  const [videoState, setVideoState] = useState<VideoState>({
    url: searchParams.get('video') || DEFAULT_VIDEO.url,
    title: DEFAULT_VIDEO.title,
    type: 'youtube',
    currentTime: 0,
    isPlaying: false,
    timestamp: Date.now(),
  });
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>('');

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Mobile active tab ('chat' | 'call' | 'info')
  const [mobileTab, setMobileTab] = useState<'chat' | 'call' | 'info'>('chat');

  // Initialize Socket connection
  useEffect(() => {
    if (!roomId) return;

    const initialName = searchParams.get('name') || '';
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || (typeof window !== 'undefined' ? window.location.origin : '');

    const socketInstance: Socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      timeout: 10000,
    });

    socketInstance.on('connect', () => {
      setSocketConnected(true);
      setConnectionWarning(false);
      socketInstance.emit('join-room', {
        roomId,
        userName: initialName || undefined,
      });
    });

    socketInstance.on('connect_error', () => {
      setSocketConnected(false);
      setConnectionWarning(true);
    });

    socketInstance.on('room-error', (data: { message?: string }) => {
      setConnectionWarning(true);
      setSyncStatus(data.message || 'Unable to join this room');
    });

    socketInstance.on('room-joined', (data) => {
      if (data.user?.name) setUserName(data.user.name);
      setUsersCount(data.usersCount);
      if (data.participants) setParticipants(data.participants);
      if (data.videoState && !searchParams.get('video')) {
        setVideoState(data.videoState);
      }
    });

    socketInstance.on('peer-joined', (data) => {
      setUsersCount(data.usersCount);
      if (data.participants) setParticipants(data.participants);
      setSyncStatus(`${data.peerName} joined the party`);
    });

    socketInstance.on('peer-left', (data) => {
      setUsersCount(data.usersCount);
      if (data.participants) setParticipants(data.participants);
      setSyncStatus(`${data.peerName || 'Someone'} left`);
    });

    socketInstance.on('host-changed', (data) => {
      if (data.participants) setParticipants(data.participants);
      setSyncStatus(`${data.hostName || 'A participant'} is now the host`);
    });

    socketInstance.on('chat-message', (message: ChatMessage) => {
      setMessages((prev) => [...prev, message]);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [roomId, searchParams]);

  // Copy shareable link
  const handleCopyLink = () => {
    if (typeof window === 'undefined') return;
    const copyPromise = navigator.clipboard?.writeText
      ? navigator.clipboard.writeText(window.location.href)
      : Promise.reject(new Error('Clipboard API unavailable'));
    copyPromise.catch(() => {
      const textarea = document.createElement('textarea');
      textarea.value = window.location.href;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }).finally(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  // Change video
  const handleSelectVideo = (newVideo: { url: string; title: string; type?: string }) => {
    setVideoState((prev) => ({
      ...prev,
      url: newVideo.url,
      title: newVideo.title,
      type: (newVideo.type as any) || 'youtube',
      currentTime: 0,
      isPlaying: false,
    }));

    if (socket) {
      socket.emit('video-change', {
        roomId,
        video: newVideo,
      });
    }
  };

  // Send chat message
  const handleSendMessage = (text: string) => {
    if (!socket || !text.trim()) return;
    socket.emit('send-message', {
      roomId,
      text: text.trim(),
      senderName: userName,
    });
  };

  // Leave room
  const handleLeaveRoom = () => {
    if (socket) {
      socket.emit('leave-room');
      socket.disconnect();
    }
    router.push('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#07090e]">
      <Header
        roomId={roomId}
        usersCount={usersCount}
        participants={participants}
        onLeaveRoom={handleLeaveRoom}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-6 py-4 flex flex-col gap-4">
        {/* Socket Server Configuration Warning on Vercel */}
        {connectionWarning && !socketConnected && (
          <div className="w-full p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>
                <strong>Connecting to real-time server...</strong> If deployed on Vercel, ensure your{' '}
                <code className="px-1 py-0.5 rounded bg-black/40 text-amber-200">NEXT_PUBLIC_SOCKET_URL</code>{' '}
                environment variable points to your free Socket server (e.g. Render / Railway).
              </span>
            </div>
          </div>
        )}

        {/* Waiting For Group Banner */}
        {usersCount < 2 && (
          <div className="w-full p-3.5 sm:p-4 rounded-2xl cinema-card border border-indigo-500/30 bg-indigo-950/20 flex flex-col sm:flex-row items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-3 text-center sm:text-left">
              <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 shrink-0">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Your Room is Live! Invite friends to watch together.
                </h3>
                <p className="text-xs text-slate-400">
                  Share this link with anyone you want in the watch party. Anyone with the link can join!
                </p>
              </div>
            </div>

            <button
              onClick={handleCopyLink}
              className={`w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-md ${
                copiedLink
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30'
              }`}
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>Copy Invite Link</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Main Grid: Cinema Theater on Left, Interactive Hub on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Cinema Video Theater (Left 8 cols on desktop) */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <VideoPlayer
              socket={socket}
              roomId={roomId}
              initialVideoState={videoState}
              onOpenSelector={() => setIsSelectorOpen(true)}
              syncStatus={syncStatus}
              setSyncStatus={setSyncStatus}
            />

            <div className="hidden lg:block">
              <AuthorizedNotice />
            </div>
          </div>

          {/* Interactive Hub (Right 4 cols on desktop) */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* Mobile Tab Switcher */}
            <div className="lg:hidden flex items-center p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
              <button
                onClick={() => setMobileTab('chat')}
                className={`flex-1 py-2 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-all ${
                  mobileTab === 'chat'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat</span>
              </button>

              <button
                onClick={() => setMobileTab('call')}
                className={`flex-1 py-2 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-all ${
                  mobileTab === 'call'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>Voice & Cam</span>
              </button>

              <button
                onClick={() => setMobileTab('info')}
                className={`flex-1 py-2 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-all ${
                  mobileTab === 'info'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Info className="w-3.5 h-3.5" />
                <span>Policy</span>
              </button>
            </div>

            {/* Desktop shows both Call and Chat stacked; Mobile shows selected tab */}
            <div className={`space-y-4 ${mobileTab === 'call' ? 'block' : 'hidden lg:block'}`}>
              <CallPanel
                socket={socket}
                roomId={roomId}
                usersCount={usersCount}
                participants={participants}
                userName={userName}
              />
            </div>

            <div className={`space-y-4 ${mobileTab === 'chat' ? 'block' : 'hidden lg:block'}`}>
              <ChatPanel
                socket={socket}
                roomId={roomId}
                userName={userName}
                messages={messages}
                onSendMessage={handleSendMessage}
              />
            </div>

            <div className={`space-y-4 ${mobileTab === 'info' ? 'block' : 'hidden'}`}>
              <AuthorizedNotice />
            </div>
          </div>
        </div>
      </main>

      {/* Video Selector Modal */}
      <VideoSelectorModal
        isOpen={isSelectorOpen}
        onClose={() => setIsSelectorOpen(false)}
        currentUrl={videoState.url}
        onSelectVideo={handleSelectVideo}
      />
    </div>
  );
}

// Wrap in Suspense boundary for Next.js App Router & Vercel deployment
export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#07090e] text-slate-300 text-sm">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-indigo-500 animate-ping" />
            <span>Loading watch room...</span>
          </div>
        </div>
      }
    >
      <RoomContent />
    </Suspense>
  );
}
