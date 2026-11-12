export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
}

export interface VideoState {
  url: string;
  title: string;
  type?: 'youtube' | 'mp4' | 'vimeo' | 'stream' | 'other';
  currentTime: number;
  isPlaying: boolean;
  updatedBy?: string;
  timestamp: number;
}

export interface RoomParticipant {
  id: string;
  name: string;
  joinedAt: number;
  isHost: boolean;
}

export interface PeerCallInfo {
  peerId: string;
  peerName: string;
  stream: MediaStream | null;
  inCall: boolean;
  isAudioMuted: boolean;
  isVideoOff: boolean;
}

export interface SampleVideo {
  id: string;
  title: string;
  description: string;
  url: string;
  thumbnail: string;
  duration: string;
  platform: 'YouTube' | 'Direct MP4' | 'Vimeo' | 'Stream';
  license: string;
}
