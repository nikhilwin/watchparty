'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Socket } from 'socket.io-client';
import {
  Film,
  RefreshCw,
  FolderOpen,
  Volume2,
  VolumeX,
  Maximize,
  Play,
  Pause,
  AlertCircle,
  Youtube,
  Globe
} from 'lucide-react';
import { VideoState } from '@/types';
import { detectVideoPlatform } from '@/lib/sampleVideos';

const ReactPlayer = dynamic(() => import('react-player'), { ssr: false });

const getSynchronizedTime = (
  currentTime: number,
  isPlaying: boolean,
  timestamp?: number
) => {
  if (!isPlaying || typeof timestamp !== 'number') return currentTime;
  return currentTime + Math.max(0, Date.now() - timestamp) / 1000;
};

interface VideoPlayerProps {
  socket: Socket | null;
  roomId: string;
  initialVideoState: VideoState;
  onOpenSelector: () => void;
  syncStatus: string;
  setSyncStatus: (status: string) => void;
}

export default function VideoPlayer({
  socket,
  roomId,
  initialVideoState,
  onOpenSelector,
  syncStatus,
  setSyncStatus,
}: VideoPlayerProps) {
  const playerRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [currentVideo, setCurrentVideo] = useState<{ url: string; title: string }>({
    url: initialVideoState.url,
    title: initialVideoState.title,
  });

  const [hasMounted, setHasMounted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  // Guard flag to prevent echo loops when remote actions arrive
  const isRemoteActionRef = useRef<boolean>(false);
  const lastEmittedTimeRef = useRef<number>(0);
  const pendingSeekRef = useRef<number | null>(null);
  const manualSyncPendingRef = useRef(false);

  const applyPlaybackTime = useCallback((time: number) => {
    pendingSeekRef.current = time;
    const player = playerRef.current;
    if (player && player.readyState > 0) {
      player.currentTime = time;
      pendingSeekRef.current = null;
    }
  }, []);

  const applyPendingSeek = useCallback(() => {
    const pendingTime = pendingSeekRef.current;
    const player = playerRef.current;
    if (pendingTime !== null && player && player.readyState > 0) {
      player.currentTime = pendingTime;
      pendingSeekRef.current = null;
    }
  }, []);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    setCurrentVideo({
      url: initialVideoState.url,
      title: initialVideoState.title,
    });
    const synchronizedTime = getSynchronizedTime(
      initialVideoState.currentTime || 0,
      Boolean(initialVideoState.isPlaying),
      initialVideoState.timestamp
    );
    setCurrentTime(synchronizedTime);
    setIsPlaying(Boolean(initialVideoState.isPlaying));
    applyPlaybackTime(synchronizedTime);
  }, [
    applyPlaybackTime,
    initialVideoState.currentTime,
    initialVideoState.isPlaying,
    initialVideoState.timestamp,
    initialVideoState.title,
    initialVideoState.url,
  ]);

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '00:00';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Socket event listeners for synchronization across all users
  useEffect(() => {
    if (!socket) return;

    // Remote Play
    const handleRemotePlay = ({
      currentTime: remoteTime,
      timestamp,
      senderName,
    }: {
      currentTime: number;
      timestamp?: number;
      senderName?: string;
    }) => {
      isRemoteActionRef.current = true;
      setSyncStatus(`${senderName || 'A friend'} pressed Play`);

      const synchronizedTime = getSynchronizedTime(remoteTime, true, timestamp);
      if (Math.abs((playerRef.current?.currentTime || 0) - synchronizedTime) > 0.8) {
        applyPlaybackTime(synchronizedTime);
      }
      setCurrentTime(synchronizedTime);

      setIsPlaying(true);
      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 400);
    };

    // Remote Pause
    const handleRemotePause = ({
      currentTime: remoteTime,
      senderName,
    }: {
      currentTime: number;
      senderName?: string;
    }) => {
      isRemoteActionRef.current = true;
      setSyncStatus(`${senderName || 'A friend'} pressed Pause`);

      if (Math.abs((playerRef.current?.currentTime || 0) - remoteTime) > 0.8) {
        applyPlaybackTime(remoteTime);
      }
      setCurrentTime(remoteTime);

      setIsPlaying(false);
      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 400);
    };

    // Remote Seek
    const handleRemoteSeek = ({
      currentTime: remoteTime,
      isPlaying: remoteIsPlaying,
      timestamp,
      senderName,
    }: {
      currentTime: number;
      isPlaying?: boolean;
      timestamp?: number;
      senderName?: string;
    }) => {
      isRemoteActionRef.current = true;
      setSyncStatus(`${senderName || 'A friend'} jumped to ${formatTime(remoteTime)}`);

      const synchronizedTime = getSynchronizedTime(remoteTime, remoteIsPlaying === true, timestamp);
      applyPlaybackTime(synchronizedTime);
      setCurrentTime(synchronizedTime);

      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 400);
    };

    // Remote Video Change
    const handleRemoteVideoChange = ({ video, senderName }: { video: { url: string; title: string }; senderName?: string }) => {
      isRemoteActionRef.current = true;
      setVideoError(null);
      setCurrentVideo(video);
      applyPlaybackTime(0);
      setCurrentTime(0);
      setIsPlaying(false);
      setSyncStatus(`${senderName || 'Someone'} loaded "${video.title}"`);

      setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 500);
    };

    const handlePeerSyncResponse = ({ videoState }: { videoState: VideoState }) => {
      if (!videoState) return;

      isRemoteActionRef.current = true;
      if (videoState.url && videoState.url !== currentVideo.url) {
        setCurrentVideo({ url: videoState.url, title: videoState.title });
      }

      if (typeof videoState.currentTime === 'number') {
        const synchronizedTime = getSynchronizedTime(
          videoState.currentTime,
          videoState.isPlaying,
          videoState.timestamp
        );
        if (Math.abs((playerRef.current?.currentTime || 0) - synchronizedTime) > 1) {
          applyPlaybackTime(synchronizedTime);
        }
        setCurrentTime(synchronizedTime);
      }

      setIsPlaying(videoState.isPlaying);
      if (manualSyncPendingRef.current) {
        manualSyncPendingRef.current = false;
        setSyncStatus('In sync with party');
      }

      setTimeout(() => { isRemoteActionRef.current = false; }, 500);
    };

    socket.on('peer-video-play', handleRemotePlay);
    socket.on('peer-video-pause', handleRemotePause);
    socket.on('peer-video-seek', handleRemoteSeek);
    socket.on('peer-video-change', handleRemoteVideoChange);
    socket.on('peer-sync-response', handlePeerSyncResponse);

    return () => {
      socket.off('peer-video-play', handleRemotePlay);
      socket.off('peer-video-pause', handleRemotePause);
      socket.off('peer-video-seek', handleRemoteSeek);
      socket.off('peer-video-change', handleRemoteVideoChange);
      socket.off('peer-sync-response', handlePeerSyncResponse);
    };
  }, [socket, roomId, currentVideo, applyPlaybackTime]);

  useEffect(() => {
    if (!socket) return;
    const requestSync = () => socket.emit('sync-request', { roomId });
    socket.on('connect', requestSync);
    if (socket.connected) requestSync();
    return () => {
      socket.off('connect', requestSync);
    };
  }, [socket, roomId]);

  useEffect(() => {
    if (!socket || !isPlaying) return;
    const intervalId = window.setInterval(() => {
      socket.emit('sync-request', { roomId });
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [socket, roomId, isPlaying]);

  // Local Player Events
  const handlePlayerPlay = () => {
    setIsPlaying(true);
    if (isRemoteActionRef.current) return;
    if (!socket) return;

    const cur = playerRef.current?.currentTime ?? currentTime;
    socket.emit('video-play', { roomId, currentTime: cur });
    setSyncStatus('You pressed Play');
  };

  const handlePlayerPause = () => {
    setIsPlaying(false);
    if (isRemoteActionRef.current) return;
    if (!socket) return;

    const cur = playerRef.current?.currentTime ?? currentTime;
    socket.emit('video-pause', { roomId, currentTime: cur });
    setSyncStatus('You pressed Pause');
  };

  const handlePlayerTimeUpdate = (event: React.SyntheticEvent<HTMLVideoElement>) => {
    if (pendingSeekRef.current !== null && event.currentTarget.readyState > 0) {
      event.currentTarget.currentTime = pendingSeekRef.current;
      pendingSeekRef.current = null;
    }
    if (!isSeeking) {
      setCurrentTime(event.currentTarget.currentTime);
    }
  };

  const handlePlayerDuration = (event: React.SyntheticEvent<HTMLVideoElement>) => {
    const playerDuration = event.currentTarget.duration;
    if (Number.isFinite(playerDuration)) setDuration(playerDuration);
    setVideoError(null);
  };

  const handlePlayerError = (event: React.SyntheticEvent<HTMLVideoElement>) => {
    console.error('Video Player Error:', event.currentTarget.error);
    setVideoError(
      'Could not stream this video. Please verify the URL is public and embeddable.'
    );
  };

  // Local Controls
  const togglePlay = () => {
    setIsPlaying((playing) => !playing);
  };

  const handleScrubberMouseDown = () => {
    setIsSeeking(true);
  };

  const handleScrubberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = parseFloat(e.target.value);
    setCurrentTime(target);
  };

  const handleScrubberMouseUp = (e: React.MouseEvent<HTMLInputElement> | React.TouchEvent<HTMLInputElement>) => {
    setIsSeeking(false);
    const target = currentTime;
    if (playerRef.current) {
      playerRef.current.currentTime = target;
    }

    if (!socket) return;
    if (Math.abs(target - lastEmittedTimeRef.current) > 0.5) {
      lastEmittedTimeRef.current = target;
      socket.emit('video-seek', { roomId, currentTime: target });
      setSyncStatus(`You jumped to ${formatTime(target)}`);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    setIsMuted(newVol === 0);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      containerRef.current.requestFullscreen().catch(() => {});
    }
  };

  const requestResync = () => {
    if (!socket) return;
    manualSyncPendingRef.current = true;
    setSyncStatus('Syncing with party...');
    socket.emit('sync-request', { roomId });
  };

  const platform = detectVideoPlatform(currentVideo.url);

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col w-full rounded-2xl overflow-hidden cinema-card border border-slate-800 bg-black group"
    >
      {/* Top Header inside Video Theater */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/95 via-black/60 to-transparent z-20">
        <div className="flex items-center gap-2 max-w-[65%]">
          {platform === 'YouTube' ? (
            <Youtube className="w-4 h-4 text-rose-500 shrink-0" />
          ) : (
            <Globe className="w-4 h-4 text-indigo-400 shrink-0" />
          )}
          <h2 className="text-sm font-semibold text-white truncate" title={currentVideo.title}>
            {currentVideo.title}
          </h2>
          <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 shrink-0">
            {platform}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Sync status feedback */}
          {syncStatus && (
            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-slate-900/90 text-slate-300 border border-slate-700/80 animate-in fade-in">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
              {syncStatus}
            </span>
          )}

          {/* Re-sync Button */}
          <button
            onClick={requestResync}
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors"
            title="Force re-sync playback with party"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Change Video Button */}
          <button
            onClick={onOpenSelector}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-medium shadow-md shadow-indigo-600/20 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Change Video</span>
          </button>
        </div>
      </div>

      {/* Video Canvas Container */}
      <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden">
        {videoError ? (
          <div className="p-6 text-center max-w-md space-y-3 z-10">
            <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
            <h3 className="text-base font-semibold text-white">Video Load Error</h3>
            <p className="text-xs text-slate-400">{videoError}</p>
            <button
              onClick={onOpenSelector}
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors"
            >
              Choose Another Video
            </button>
          </div>
        ) : hasMounted ? (
          <div className="w-full h-full pointer-events-auto">
            <ReactPlayer
              ref={playerRef}
              src={currentVideo.url}
              playing={isPlaying}
              volume={volume}
              muted={isMuted}
              controls={false}
              width="100%"
              height="100%"
              playsInline
              preload="auto"
              onPlay={handlePlayerPlay}
              onPause={handlePlayerPause}
              onTimeUpdate={handlePlayerTimeUpdate}
              onDurationChange={handlePlayerDuration}
              onLoadedMetadata={applyPendingSeek}
              onCanPlay={applyPendingSeek}
              onError={handlePlayerError}
              config={{
                youtube: {
                  rel: 0,
                },
              }}
            />
          </div>
        ) : (
          <div className="text-slate-500 text-xs">Loading theater...</div>
        )}

        {/* Center Play/Pause Overlay */}
        <button
          onClick={togglePlay}
          className={`absolute inset-0 m-auto w-16 h-16 rounded-full bg-indigo-600/80 hover:bg-indigo-500 text-white flex items-center justify-center shadow-2xl backdrop-blur-md transition-all duration-200 z-10 ${
            isPlaying ? 'opacity-0 scale-75 group-hover:opacity-60 group-hover:scale-100' : 'opacity-90 scale-100'
          }`}
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 fill-current ml-1" />}
        </button>
      </div>

      {/* Custom Bottom Control Bar */}
      <div className="px-4 py-3 bg-slate-950/95 border-t border-slate-800/80 space-y-2 z-20">
        {/* Progress Scrubber */}
        <div className="relative flex items-center group/scrubber">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.1}
            value={currentTime}
            onMouseDown={handleScrubberMouseDown}
            onTouchStart={handleScrubberMouseDown}
            onChange={handleScrubberChange}
            onMouseUp={handleScrubberMouseUp}
            onTouchEnd={handleScrubberMouseUp}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:h-2 transition-all"
          />
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-between text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-900 transition-colors"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
            </button>

            {/* Time display */}
            <div className="font-mono text-xs text-slate-400">
              <span className="text-white font-medium">{formatTime(currentTime)}</span>
              <span className="mx-1">/</span>
              <span>{formatTime(duration)}</span>
            </div>

            {/* Volume */}
            <div className="flex items-center gap-1.5 ml-2">
              <button
                onClick={toggleMute}
                className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-16 h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-indigo-400/90 font-medium px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 hidden sm:inline">
              Group Synced
            </span>
            <button
              onClick={toggleFullscreen}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-900 transition-colors"
              title="Toggle Fullscreen"
            >
              <Maximize className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
