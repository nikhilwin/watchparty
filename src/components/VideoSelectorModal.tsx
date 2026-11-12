'use client';

import React, { useState } from 'react';
import { SAMPLE_VIDEOS, detectVideoPlatform } from '@/lib/sampleVideos';
import { SampleVideo } from '@/types';
import {
  X,
  Play,
  Link as LinkIcon,
  Sparkles,
  AlertCircle,
  Youtube,
  Globe,
  Film,
  Check
} from 'lucide-react';

interface VideoSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUrl: string;
  onSelectVideo: (video: { url: string; title: string; type?: string }) => void;
}

export default function VideoSelectorModal({
  isOpen,
  onClose,
  currentUrl,
  onSelectVideo,
}: VideoSelectorModalProps) {
  const [customUrl, setCustomUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const detectedPlatform = detectVideoPlatform(customUrl.trim());

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = customUrl.trim();
    if (!trimmed) {
      setError('Please enter a video URL.');
      return;
    }

    try {
      const parsed = new URL(trimmed);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        setError('URL must start with http:// or https://');
        return;
      }
    } catch {
      setError('Please enter a valid URL.');
      return;
    }

    const platform = detectVideoPlatform(trimmed);

    onSelectVideo({
      url: trimmed,
      title: customTitle.trim() || `${platform} Video`,
      type: platform.toLowerCase(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl cinema-card border border-slate-700 shadow-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Title */}
        <div className="mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs font-semibold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            Media Streamer
          </div>
          <h2 className="text-xl font-bold text-white">Stream Any Video Together</h2>
          <p className="text-xs text-slate-400 mt-1">
            Paste a <strong>YouTube</strong> link, <strong>Vimeo</strong> link, or any <strong>online video URL (.mp4, .webm, stream)</strong> to watch synchronously with your group.
          </p>
        </div>

        {/* Custom URL Input Section */}
        <form onSubmit={handleCustomSubmit} className="mb-6 p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-200">
            <div className="flex items-center gap-2">
              <LinkIcon className="w-4 h-4 text-indigo-400" />
              <span>Paste Video URL</span>
            </div>
            {customUrl.trim() && (
              <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                {detectedPlatform === 'YouTube' ? (
                  <Youtube className="w-3 h-3 text-rose-400" />
                ) : (
                  <Globe className="w-3 h-3 text-emerald-400" />
                )}
                Detected: {detectedPlatform}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <input
              type="url"
              placeholder="e.g. https://www.youtube.com/watch?v=... or https://.../video.mp4"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
            <input
              type="text"
              placeholder="Video Title (optional, e.g. 'Chill Beats with Friends' or 'Indie Film')"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400">
              Supports YouTube, Vimeo, direct MP4, WebM, and online video streams.
            </span>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all shadow-md shadow-indigo-600/30"
            >
              Stream Video
            </button>
          </div>
        </form>

        {/* Preset Sample Videos */}
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center justify-between">
            <span>Featured Video Presets</span>
            <span className="text-xs text-slate-500 font-normal">Click to play instantly</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SAMPLE_VIDEOS.map((video) => {
              const isSelected = video.url === currentUrl;
              return (
                <div
                  key={video.id}
                  onClick={() => {
                    onSelectVideo({ url: video.url, title: video.title, type: video.platform.toLowerCase() });
                    onClose();
                  }}
                  className={`group cursor-pointer p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500/50'
                      : 'bg-slate-900/60 border-slate-800 hover:bg-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-sm text-white group-hover:text-indigo-300 transition-colors line-clamp-1">
                      {video.title}
                    </span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded shrink-0 ${
                      video.platform === 'YouTube' ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40' : 'bg-slate-800 text-slate-300'
                    }`}>
                      {video.platform}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-2 mb-2">
                    {video.description}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1.5 border-t border-slate-800/60">
                    <span className="truncate max-w-[190px] text-slate-400 font-mono text-[10px]">
                      {video.duration}
                    </span>
                    <span className="flex items-center gap-1 text-indigo-400 font-medium group-hover:translate-x-0.5 transition-transform">
                      <Play className="w-3 h-3 fill-current" />
                      Play
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
