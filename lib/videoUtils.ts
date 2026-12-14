import { VideoPlatform } from './types';

/**
 * Extracts YouTube Video ID from any YouTube URL format:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://music.youtube.com/watch?v=VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://m.youtube.com/watch?v=VIDEO_ID
 */
export function parseYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  const cleanUrl = url.trim();

  const regex =
    /(?:youtube(?:-nocookie)?\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/|music\.youtube\.com\/watch\?v=)([^"&?\/\s]{11})/;
  const match = cleanUrl.match(regex);
  if (match && match[1]) {
    return match[1];
  }

  // If already an 11-character video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(cleanUrl)) {
    return cleanUrl;
  }

  return null;
}

/**
 * Extracts YouTube Playlist ID from URLs like:
 * - https://youtube.com/playlist?list=OLAK5uy_...
 * - https://www.youtube.com/embed/videoseries?list=...
 */
export function parseYouTubePlaylistId(url: string): string | null {
  if (!url) return null;
  const cleanUrl = url.trim();
  if (!/youtube(?:-nocookie)?\.com/i.test(cleanUrl)) return null;
  const match = cleanUrl.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  return match && match[1] ? match[1] : null;
}

/**
 * Extracts numeric TikTok Video ID from full or embed TikTok URLs:
 * - https://www.tiktok.com/@user/video/7614202658093534495
 * - https://www.tiktok.com/@user/photo/7614202658093534495
 * - https://www.tiktok.com/player/v1/7614202658093534495
 * - https://www.tiktok.com/embed/v2/7614202658093534495
 */
export function parseTikTokVideoId(url: string): string | null {
  if (!url) return null;
  const cleanUrl = url.trim();
  const match = cleanUrl.match(
    /tiktok\.com\/(?:@[^\/\s]+\/(?:video|photo)|embed(?:\/v2)?|player\/v1)\/(\d{10,25})/i
  );
  if (match && match[1]) {
    return match[1];
  }
  return null;
}

/**
 * Detects shortened TikTok share links (e.g. tiktok.com/t/..., vm.tiktok.com/..., vt.tiktok.com/...)
 */
export function isTikTokShortUrl(url: string): boolean {
  if (!url) return false;
  const cleanUrl = url.trim();
  return (
    /^https?:\/\/(?:vm|vt)\.tiktok\.com\//i.test(cleanUrl) ||
    /^https?:\/\/(?:www\.|m\.)?tiktok\.com\/t\/[a-zA-Z0-9_-]+/i.test(cleanUrl)
  );
}

/**
 * Detects video platform from URL string
 */
export function detectVideoPlatform(url: string): VideoPlatform {
  if (!url) return 'youtube';
  const lower = url.toLowerCase();
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.includes('facebook.com') || lower.includes('fb.watch')) return 'facebook';
  return 'youtube';
}

/**
 * Generates high quality thumbnail URL from video URL or ID
 */
export function getVideoThumbnailUrl(url: string, platform?: VideoPlatform): string {
  const plat = platform || detectVideoPlatform(url);
  if (plat === 'youtube') {
    const videoId = parseYouTubeVideoId(url);
    if (videoId) {
      return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    }
  }
  return '';
}

/**
 * Generates an iframe-compatible embed URL for YouTube (videos, Shorts, playlists) and TikTok.
 * Returns empty string if a URL cannot be embedded directly (e.g. unresolved TikTok short link).
 */
export function getVideoEmbedUrl(url: string, platform?: VideoPlatform): string {
  if (!url) return '';
  const cleanUrl = url.trim();
  const plat = platform || detectVideoPlatform(cleanUrl);

  if (plat === 'youtube') {
    const videoId = parseYouTubeVideoId(cleanUrl);
    if (videoId) {
      return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
    }
    const playlistId = parseYouTubePlaylistId(cleanUrl);
    if (playlistId) {
      return `https://www.youtube-nocookie.com/embed/videoseries?list=${playlistId}`;
    }
  }

  if (plat === 'tiktok') {
    const tikTokId = parseTikTokVideoId(cleanUrl);
    if (tikTokId) {
      return `https://www.tiktok.com/player/v1/${tikTokId}?music_info=1&description=1`;
    }
    // Unresolved short link (vm.tiktok.com / tiktok.com/t/...) cannot be framed directly
    return '';
  }

  if (cleanUrl.includes('/embed/') || cleanUrl.includes('/player/v1/')) {
    return cleanUrl;
  }

  return cleanUrl;
}
