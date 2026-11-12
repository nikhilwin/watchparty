'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import AuthorizedNotice from '@/components/AuthorizedNotice';
import { SAMPLE_VIDEOS } from '@/lib/sampleVideos';
import {
  Film,
  Sparkles,
  Users,
  Video,
  MessageSquare,
  Play,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Tv,
  Youtube,
  Globe
} from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const [joinRoomId, setJoinRoomId] = useState('');
  const [userName, setUserName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const generateRoomId = () => {
    const adjectives = ['cosmic', 'midnight', 'velvet', 'starlight', 'retro', 'neon', 'aurora', 'golden'];
    const nouns = ['cinema', 'theater', 'reel', 'lounge', 'screening', 'haven', 'vault'];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const num = Math.floor(100 + Math.random() * 900);
    return `${adj}-${noun}-${num}`;
  };

  const handleCreateRoom = (selectedVideoUrl?: string) => {
    const newRoomId = generateRoomId();
    let url = `/room/${newRoomId}`;
    const params = new URLSearchParams();
    if (userName.trim()) {
      params.set('name', userName.trim());
    }
    if (selectedVideoUrl) {
      params.set('video', selectedVideoUrl);
    }
    if (params.toString()) {
      url += `?${params.toString()}`;
    }
    router.push(url);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let cleanId = joinRoomId.trim();
    if (!cleanId) {
      setError('Please enter a room code or paste an invite link.');
      return;
    }

    if (cleanId.includes('/room/')) {
      const match = cleanId.match(/\/room\/([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        cleanId = match[1];
      }
    }

    cleanId = cleanId.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();

    if (!cleanId) {
      setError('Invalid room code. Please check and try again.');
      return;
    }

    let url = `/room/${cleanId}`;
    if (userName.trim()) {
      url += `?name=${encodeURIComponent(userName.trim())}`;
    }
    router.push(url);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-12">
        {/* Hero Section */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium shadow-inner animate-in fade-in">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>Group Cinema • YouTube & Online Video Sync</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Watch Together,{' '}
            <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              Any Video With Friends.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Synchronize <strong>YouTube videos</strong> and <strong>any online video stream</strong> with two or more friends. 
            Talk via live WebRTC voice & video, and chat with instant reactions in real time.
          </p>
        </div>

        {/* Room Launch Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto w-full">
          {/* Create Room Card */}
          <div className="cinema-card-interactive p-6 sm:p-8 rounded-3xl border border-slate-800 flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/10 rounded-full blur-2xl group-hover:bg-indigo-600/20 transition-all pointer-events-none" />

            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                <Tv className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-bold text-white">Start a Watch Party</h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Launch a group screening room. Share your invite link with your friends to watch together and talk over video/voice.
              </p>

              <div className="pt-2">
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Your Display Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Alex"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="pt-6">
              <button
                onClick={() => handleCreateRoom()}
                className="w-full py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/25 transition-all hover:scale-[1.01]"
              >
                <span>Create Watch Party</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Join Room Card */}
          <div className="cinema-card-interactive p-6 sm:p-8 rounded-3xl border border-slate-800 flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-600/10 rounded-full blur-2xl group-hover:bg-purple-600/20 transition-all pointer-events-none" />

            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-600/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-bold text-white">Join Existing Room</h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Got an invite link or room code from your friends? Paste it here to join the screening right away.
              </p>

              <form onSubmit={handleJoinRoom} className="space-y-3 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Room Code or Invite Link
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. cosmic-cinema-420 or full link"
                    value={joinRoomId}
                    onChange={(e) => setJoinRoomId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                  />
                </div>

                {error && (
                  <p className="text-xs text-rose-400 font-medium">{error}</p>
                )}

                <button
                  type="submit"
                  className="w-full py-3.5 px-6 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xl shadow-purple-600/25 transition-all hover:scale-[1.01]"
                >
                  <span>Enter Room</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Featured Video Presets */}
        <div className="max-w-4xl mx-auto w-full space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Youtube className="w-5 h-5 text-rose-500" />
                <span>Featured Streams (YouTube & Open-Source)</span>
              </h3>
              <p className="text-xs text-slate-400">
                Click any preset to launch immediately, or paste your own custom YouTube/online video link inside the room.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {SAMPLE_VIDEOS.map((video) => (
              <div
                key={video.id}
                onClick={() => handleCreateRoom(video.url)}
                className="cinema-card-interactive p-4 rounded-2xl border border-slate-800 cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-white text-sm group-hover:text-indigo-300 transition-colors line-clamp-1">
                      {video.title}
                    </span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded shrink-0 ${
                      video.platform === 'YouTube' ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40' : 'bg-slate-800 text-slate-300'
                    }`}>
                      {video.platform}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2 mb-3">
                    {video.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                  <span className="text-[10px] text-slate-500 font-mono">
                    {video.duration}
                  </span>
                  <span className="flex items-center gap-1 text-indigo-400 font-semibold text-xs group-hover:translate-x-1 transition-transform">
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Launch
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto w-full pt-2">
          <div className="cinema-card p-5 rounded-2xl border border-slate-800 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
              <Youtube className="w-5 h-5" />
            </div>
            <h4 className="font-semibold text-white text-sm">YouTube & Any Online Video</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Paste YouTube URLs, Vimeo, or direct MP4/WebM links. Everyone watches synchronously with synchronized play, pause, and seek.
            </p>
          </div>

          <div className="cinema-card p-5 rounded-2xl border border-slate-800 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h4 className="font-semibold text-white text-sm">Watch With Multiple Friends</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              No 2-person limit! Invite your whole group of friends. Everyone stays in sync and can participate in chat and calls.
            </p>
          </div>

          <div className="cinema-card p-5 rounded-2xl border border-slate-800 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <Video className="w-5 h-5" />
            </div>
            <h4 className="font-semibold text-white text-sm">Multi-Peer Voice & Video</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Talk and see your friends with WebRTC voice and video tiles, complete with individual mute and camera toggles.
            </p>
          </div>
        </div>

        {/* Policy notice */}
        <div className="max-w-4xl mx-auto w-full">
          <AuthorizedNotice />
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
        <div className="max-w-4xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>Watch Together • Group Cinema & Real-Time Talk</p>
          <p className="flex items-center gap-1 text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Personal & authorized streaming
          </p>
        </div>
      </footer>
    </div>
  );
}
