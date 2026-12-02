'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Film, Copy, Check, Users, ArrowLeft, Share2, ChevronDown } from 'lucide-react';
import AuthorizedNotice from './AuthorizedNotice';
import { RoomParticipant } from '@/types';

interface HeaderProps {
  roomId?: string;
  usersCount?: number;
  participants?: RoomParticipant[];
  onLeaveRoom?: () => void;
}

export default function Header({
  roomId,
  usersCount = 1,
  participants = [],
  onLeaveRoom,
}: HeaderProps) {
  const [copied, setCopied] = useState(false);
  const [showMembers, setShowMembers] = useState(false);

  const handleCopyLink = () => {
    if (typeof window === 'undefined') return;
    const url = window.location.href;
    const copyPromise = navigator.clipboard?.writeText
      ? navigator.clipboard.writeText(url)
      : Promise.reject(new Error('Clipboard API unavailable'));
    copyPromise.catch(() => {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }).finally(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          {roomId && onLeaveRoom && (
            <button
              onClick={onLeaveRoom}
              className="p-1.5 -ml-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              title="Leave Room"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white shadow-lg shadow-indigo-600/30 group-hover:scale-105 transition-transform">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-200 bg-clip-text text-transparent">
                Watch Together
              </span>
              <span className="hidden sm:inline-block ml-2 text-[10px] font-medium tracking-wide uppercase px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Group Cinema
              </span>
            </div>
          </Link>
        </div>

        {/* Room Specific Actions */}
        {roomId ? (
          <div className="flex items-center gap-2 sm:gap-3 relative">
            {/* Group Presence Pill with Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowMembers(!showMembers)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-850 border border-slate-800 text-xs transition-colors"
                title="View Room Participants"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-slate-300 font-medium">
                  {usersCount} {usersCount === 1 ? 'Watcher' : 'Watchers'}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {/* Participants Dropdown */}
              {showMembers && (
                <div className="absolute top-full right-0 mt-2 w-56 p-3 rounded-2xl cinema-card border border-slate-700 shadow-2xl z-50 space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300 border-b border-slate-800 pb-2">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                      In Room ({usersCount})
                    </span>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1.5 pt-1">
                    {participants.length > 0 ? (
                      participants.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-slate-900/60 text-slate-300"
                        >
                          <span className="truncate max-w-[140px]">{p.name}</span>
                          {p.isHost && (
                            <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                              Host
                            </span>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-slate-500 py-1">1 Watcher</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Invite Button */}
            <button
              onClick={handleCopyLink}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl transition-all shadow-sm ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20'
              }`}
              title="Copy shareable link for friends"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Invite Friends</span>
                  <span className="sm:hidden">Invite</span>
                </>
              )}
            </button>

            <AuthorizedNotice compact />
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <AuthorizedNotice compact />
          </div>
        )}
      </div>
    </header>
  );
}
