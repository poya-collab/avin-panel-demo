export type VideoEmbedDescriptor =
  | { kind: 'iframe'; src: string; providerLabel: string }
  | { kind: 'video'; src: string; providerLabel: string }
  | { kind: 'external'; href: string; providerLabel: string }
  | { kind: 'invalid' };

/**
 * Strictly parses video/external resource URLs using an HTTPS allowlist.
 * Never returns `javascript:`, `data:`, or arbitrary iframe hosts.
 */
export function resolveVideoEmbed(rawUrl?: string): VideoEmbedDescriptor {
  if (!rawUrl || !rawUrl.trim()) return { kind: 'invalid' };

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { kind: 'invalid' };
  }

  if (parsed.protocol !== 'https:') {
    return { kind: 'invalid' };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  // YouTube
  if (host === 'www.youtube.com' || host === 'youtube.com' || host === 'm.youtube.com') {
    const videoId = parsed.searchParams.get('v');
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${videoId}`,
        providerLabel: 'YouTube',
      };
    }
    const embedMatch = /^\/embed\/([a-zA-Z0-9_-]{6,20})/.exec(path);
    if (embedMatch) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${embedMatch[1]}`,
        providerLabel: 'YouTube',
      };
    }
  }

  if (host === 'youtu.be') {
    const id = path.replace(/^\//, '').split('/')[0] ?? '';
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${id}`,
        providerLabel: 'YouTube',
      };
    }
  }

  // Aparat
  if (host === 'www.aparat.com' || host === 'aparat.com') {
    const aparatMatch = /^\/v\/([a-zA-Z0-9]+)/.exec(path);
    if (aparatMatch) {
      return {
        kind: 'iframe',
        src: `https://www.aparat.com/video/video/embed/videohash/${aparatMatch[1]}/vt/frame`,
        providerLabel: 'آپارات',
      };
    }
    if (path.includes('/video/video/embed/videohash/')) {
      return { kind: 'iframe', src: parsed.toString(), providerLabel: 'آپارات' };
    }
  }

  // Direct HTML5 Video
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(path)) {
    return { kind: 'video', src: parsed.toString(), providerLabel: 'ویدیوی مستقیم' };
  }

  // Safe external resource
  return { kind: 'external', href: parsed.toString(), providerLabel: host };
}

export function isSafeExternalUrl(rawUrl?: string): boolean {
  if (!rawUrl || !rawUrl.trim()) return true;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
