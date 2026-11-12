'use client';

import React, { useState } from 'react';
import { ShieldCheck, Info, X, ExternalLink, AlertTriangle } from 'lucide-react';

interface AuthorizedNoticeProps {
  compact?: boolean;
}

export default function AuthorizedNotice({ compact = false }: AuthorizedNoticeProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (compact) {
    return (
      <>
        <button
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-colors"
          title="Click to view Content Authorization & Terms"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Authorized Videos Only</span>
        </button>

        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
            <div className="relative w-full max-w-lg p-6 rounded-2xl cinema-card border border-slate-700 shadow-2xl">
              <button
                onClick={() => setIsOpen(false)}
                className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Authorized Content Policy</h3>
                  <p className="text-xs text-slate-400">Respect copyright & creator rights</p>
                </div>
              </div>

              <div className="space-y-3 text-sm text-slate-300">
                <p>
                  <strong className="text-white">Watch Together</strong> is built strictly for viewing 
                  content you personally own, have recorded, or are legally authorized to stream 
                  (such as Creative Commons or open-source test videos).
                </p>

                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-2">
                  <div className="flex items-start gap-2 text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span><strong>No Commercial Streamers:</strong> This application does not integrate with, bypass, or stream from Netflix, Prime Video, Disney+, Hulu, or similar DRM-protected platforms.</span>
                  </div>
                  <div className="flex items-start gap-2 text-emerald-300">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                    <span><strong>Pre-loaded Test Videos:</strong> We include public domain & Creative Commons test videos (e.g. Blender Foundation films) for immediate testing.</span>
                  </div>
                </div>

                <p className="text-xs text-slate-400">
                  By using this app, you confirm that you hold the necessary rights or licenses for any custom video URL you load into the shared player.
                </p>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors shadow-lg shadow-indigo-600/20"
                >
                  I Understand
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="w-full p-4 rounded-2xl cinema-card border border-emerald-500/20 bg-emerald-950/20 text-slate-300 text-sm">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h4 className="font-semibold text-white text-sm flex items-center gap-2">
            Authorized Video Content Notice
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 uppercase tracking-wider font-bold">Important</span>
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            Watch Together synchronizes direct video playback between two friends. Only use direct MP4 video URLs 
            that you own or have explicit authorization to view and share (e.g., your own video uploads, home videos, or 
            permissive Creative Commons media).
          </p>
          <p className="text-[11px] text-slate-400">
            Commercial streaming services (Netflix, Amazon Prime, Disney+, etc.) are proprietary DRM platforms and are not supported.
          </p>
        </div>
      </div>
    </div>
  );
}
