import { SampleVideo } from '@/types';

export const SAMPLE_VIDEOS: SampleVideo[] = [
  {
    id: 'yt-big-buck-bunny',
    title: 'Big Buck Bunny (YouTube 4K)',
    description: 'Blender Foundation open-source animation classic hosted on YouTube.',
    url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    thumbnail: 'https://img.youtube.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
    duration: '10:34',
    platform: 'YouTube',
    license: 'Creative Commons Attribution 3.0 (Blender)'
  },
  {
    id: 'yt-sintel',
    title: 'Sintel - Fantasy Short (YouTube)',
    description: 'Epic open movie about a girl and her baby dragon companion.',
    url: 'https://www.youtube.com/watch?v=eRsGyueVLvQ',
    thumbnail: 'https://img.youtube.com/vi/eRsGyueVLvQ/hqdefault.jpg',
    duration: '14:48',
    platform: 'YouTube',
    license: 'Creative Commons Attribution 3.0 (Blender)'
  },
  {
    id: 'yt-tears-of-steel',
    title: 'Tears of Steel - Sci-Fi VFX (YouTube)',
    description: 'Action-packed dystopian visual effects short film set in Amsterdam.',
    url: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    thumbnail: 'https://img.youtube.com/vi/R6MlUcmOul8/hqdefault.jpg',
    duration: '12:14',
    platform: 'YouTube',
    license: 'Creative Commons Attribution 3.0 (Blender)'
  },
  {
    id: 'mp4-big-buck-bunny',
    title: 'Big Buck Bunny (Direct MP4)',
    description: 'Direct high-bitrate .mp4 file stream hosted on Google Cloud Storage.',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    thumbnail: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/BigBuckBunny.jpg',
    duration: '09:56',
    platform: 'Direct MP4',
    license: 'Creative Commons Attribution 3.0'
  },
  {
    id: 'mp4-tears-of-steel',
    title: 'Tears of Steel (Direct MP4)',
    description: 'Direct 1080p MP4 file stream for instant testing.',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    thumbnail: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/TearsOfSteel.jpg',
    duration: '12:14',
    platform: 'Direct MP4',
    license: 'Creative Commons Attribution 3.0'
  },
  {
    id: 'mp4-elephants-dream',
    title: 'Elephants Dream (Direct MP4)',
    description: 'The worlds first open movie 3D animation project.',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    thumbnail: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ElephantsDream.jpg',
    duration: '10:53',
    platform: 'Direct MP4',
    license: 'Creative Commons Attribution 2.5'
  }
];

export const DEFAULT_VIDEO = SAMPLE_VIDEOS[0];

export function detectVideoPlatform(url: string): 'YouTube' | 'Vimeo' | 'Direct MP4' | 'Stream' | 'Online Video' {
  if (!url) return 'Online Video';
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YouTube';
  if (lower.includes('vimeo.com')) return 'Vimeo';
  if (lower.endsWith('.mp4') || lower.includes('.mp4?')) return 'Direct MP4';
  if (lower.endsWith('.m3u8') || lower.includes('.m3u8?')) return 'Stream';
  if (lower.endsWith('.webm') || lower.includes('.webm?')) return 'Direct MP4';
  return 'Online Video';
}
