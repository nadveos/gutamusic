import { Buffer } from 'buffer';
import { getServerAdminPb } from '../pocketbase';
import {
  extractSpotifyArtistId,
  extractSpotifyAlbumId,
  extractSpotifyTrackId,
  getSpotifyAccessToken,
  searchSpotifyArtist,
} from './spotifyService';

function getSpotifyCredentials(): { clientId: string; clientSecret: string } {
  return {
    clientId: process.env.SPOTIFY_CLIENT_ID?.trim() || '',
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET?.trim() || '',
  };
}
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://guta.musica.ar').replace(
  /\/+$/,
  ''
);
const PLAYLIST_ID =
  process.env.NEXT_PUBLIC_SPOTIFY_PLAYLIST_ID || '5eprX7q6HoedI2nnnHEE2H';
const AI_PLAYLIST_ID =
  process.env.NEXT_PUBLIC_SPOTIFY_AI_PLAYLIST_ID || '5HNrQyuCMkysSsDhyY5yza';

// ID oficial en Spotify de Raúl Domingo (fallback si no tuviera link en su ficha)
const RAUL_DOMINGO_SPOTIFY_ID = '0AMd5Lv1a9CTAdLfbIkf8F';
// Artista amigo invitado que se mantiene siempre en la rotación aunque no tenga ficha en el sitio
const PROTECTED_FRIEND_ARTIST_NAME = 'Carlos Yoel Moreno';

// Artistas excepcionales / relevantes: excluidos del filtro compacto (top histórico + último lanzamiento)
// y rotando SIEMPRE en el Top 5 al inicio de la playlist
const TOP_FIVE_VIP_ARTISTS: Array<{
  key: string;
  label: string;
  fallbackSpotifyId?: string;
  maxTracks: number;
}> = [
  {
    key: 'raul domingo',
    label: 'Raúl Domingo',
    fallbackSpotifyId: RAUL_DOMINGO_SPOTIFY_ID,
    maxTracks: 3,
  },
  {
    key: 'carlos yoel moreno',
    label: 'Carlos Yoel Moreno',
    maxTracks: 3,
  },
  {
    key: 'tupay',
    label: 'Tupay',
    maxTracks: 3,
  },
  {
    key: 'cecilia camacho',
    label: 'Cecilia Camacho',
    maxTracks: 3,
  },
  {
    key: 'ana rodrigo',
    label: 'Ana Rodrigo',
    maxTracks: 3,
  },
];

function normalizeArtistKey(name?: string): string {
  return String(name || '')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

// Artistas 100% IA históricos (fallback si aún no tienen aiLevel explícito en su ficha)
const KNOWN_FULL_AI_ARTISTS = new Set([
  'proyect404',
  'project404',
  'proyect 404',
  'project 404',
  'andres quintana',
  'aresyta',
  'songs 4 valery',
  'songs4valery',
  'leo girelo',
]);

function parseArtistSocials(artist: any): Record<string, any> {
  if (!artist?.socials) return {};
  if (typeof artist.socials === 'string') {
    try {
      const parsed = JSON.parse(artist.socials);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof artist.socials === 'object' ? artist.socials : {};
}

function getEffectiveAiLevel(artist: any): 'none' | 'assisted' | 'full_ai' {
  const socials = parseArtistSocials(artist);
  const candidates = [artist?.aiLevel, socials?.aiLevel]
    .filter((v) => typeof v === 'string')
    .map((v) => v.trim().toLowerCase());

  if (candidates.includes('full_ai')) return 'full_ai';
  if (candidates.includes('assisted')) return 'assisted';
  if (candidates.includes('none')) return 'none';

  const key = String(artist?.stageName || '')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
  return KNOWN_FULL_AI_ARTISTS.has(key) ? 'full_ai' : 'none';
}

function isAiPlaylistArtist(artist: any): boolean {
  const level = getEffectiveAiLevel(artist);
  return level === 'assisted' || level === 'full_ai';
}
const OAUTH_SETTINGS_KEY = 'spotify_playlist_oauth';
const ROTATION_LOG_KEY = 'spotify_playlist_rotation_log';

export function getSpotifyRedirectUri(): string {
  return process.env.SPOTIFY_REDIRECT_URI || `${SITE_URL}/api/spotify/callback`;
}

export function getSpotifyAuthorizeUrl(): string {
  const { clientId } = getSpotifyCredentials();
  if (!clientId) {
    throw new Error('SPOTIFY_CLIENT_ID no configurado en variables de entorno.');
  }
  const scopes = [
    'playlist-modify-public',
    'playlist-modify-private',
    'playlist-read-private',
    'playlist-read-collaborative',
    'user-read-private',
  ];
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getSpotifyRedirectUri(),
    scope: scopes.join(' '),
    show_dialog: 'true',
  });
  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}

interface StoredSpotifyOAuth {
  refreshToken: string;
  accessToken?: string;
  expiresAt?: number;
  connectedUser?: string;
  updatedAt: string;
}

export async function saveSpotifyOAuthTokens(data: StoredSpotifyOAuth): Promise<void> {
  const pb = await getServerAdminPb();
  let existing: any = null;
  try {
    existing = await pb
      .collection('site_settings')
      .getFirstListItem(`key="${OAUTH_SETTINGS_KEY}"`, { requestKey: null });
  } catch {}

  const payload = {
    key: OAUTH_SETTINGS_KEY,
    data: JSON.stringify(data),
  };

  if (existing?.id) {
    await pb.collection('site_settings').update(existing.id, payload, { requestKey: null });
  } else {
    await pb.collection('site_settings').create(payload, { requestKey: null });
  }
}

export async function getStoredSpotifyOAuth(): Promise<StoredSpotifyOAuth | null> {
  try {
    const pb = await getServerAdminPb();
    const rec = await pb
      .collection('site_settings')
      .getFirstListItem(`key="${OAUTH_SETTINGS_KEY}"`, { requestKey: null });
    if (!rec?.data) return null;
    const parsed = typeof rec.data === 'string' ? JSON.parse(rec.data) : rec.data;
    if (parsed?.refreshToken) return parsed as StoredSpotifyOAuth;
  } catch {}

  if (process.env.SPOTIFY_REFRESH_TOKEN) {
    return {
      refreshToken: process.env.SPOTIFY_REFRESH_TOKEN,
      updatedAt: new Date().toISOString(),
    };
  }
  return null;
}

/**
 * Obtiene un access_token válido con permisos de escritura sobre la playlist del usuario dueño
 */
export async function getPlaylistOwnerAccessToken(): Promise<string | null> {
  const stored = await getStoredSpotifyOAuth();
  if (!stored?.refreshToken) return null;

  if (stored.accessToken && stored.expiresAt && stored.expiresAt > Date.now() + 60000) {
    return stored.accessToken;
  }

  try {
    const { clientId, clientSecret } = getSpotifyCredentials();
    if (!clientId || !clientSecret) {
      console.error('❌ SPOTIFY_CLIENT_ID o SPOTIFY_CLIENT_SECRET no configurados en variables de entorno.');
      return null;
    }
    const creds = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${creds}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: stored.refreshToken,
      }).toString(),
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error('❌ Error renovando token OAuth de Spotify:', res.status, await res.text());
      return null;
    }

    const data = await res.json();
    const updated: StoredSpotifyOAuth = {
      ...stored,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || stored.refreshToken,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
      updatedAt: new Date().toISOString(),
    };

    await saveSpotifyOAuthTokens(updated).catch(() => {});
    return updated.accessToken || null;
  } catch (err: any) {
    console.error('❌ Excepción renovando token OAuth de Spotify:', err?.message);
    return null;
  }
}

function normalizeReleaseDate(dateStr?: string): string {
  const raw = String(dateStr || '').trim();
  if (!raw) return '0000-00-00';
  if (/^\d{4}$/.test(raw)) return `${raw}-00-00`;
  if (/^\d{4}-\d{2}$/.test(raw)) return `${raw}-00`;
  return raw;
}

function normalizeTrackTitleKey(title?: string): string {
  return String(title || '')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*-\s*(remaster|single|radio edit|version|en vivo|live).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Obtiene el track más popular de un álbum/EP/single de Spotify.
 * Si tiene más de un track, consulta /v1/tracks para elegir el de mayor popularity.
 */
async function getAlbumMostPopularTrack(
  albumId: string,
  token: string
): Promise<{ uri: string; name: string } | null> {
  try {
    const res = await fetch(
      `https://api.spotify.com/v1/albums/${albumId}/tracks?market=AR&limit=50`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items.filter((t: any) => t?.uri) : [];
    if (items.length === 0) return null;

    if (items.length === 1) {
      return { uri: items[0].uri, name: items[0].name || 'Track' };
    }

    const ids = items
      .map((t: any) => t.id)
      .filter(Boolean)
      .slice(0, 50);

    if (ids.length > 1) {
      try {
        const fullRes = await fetch(
          `https://api.spotify.com/v1/tracks?ids=${ids.join(',')}&market=AR`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          }
        );
        if (fullRes.ok) {
          const fullData = await fullRes.json();
          const fullTracks = Array.isArray(fullData?.tracks)
            ? fullData.tracks.filter((t: any) => t?.uri)
            : [];
          if (fullTracks.length > 0) {
            let best = fullTracks[0];
            for (const tr of fullTracks) {
              if ((Number(tr.popularity) || 0) > (Number(best.popularity) || 0)) {
                best = tr;
              }
            }
            return { uri: best.uri, name: best.name || 'Track' };
          }
        }
      } catch {}
    }

    return { uri: items[0].uri, name: items[0].name || 'Track' };
  } catch {
    return null;
  }
}

/**
 * Selección curada para "Top Artistas Emergentes":
 * 1. Top Track histórico #1 del artista (canción más escuchada según Spotify top-tracks).
 * 2. Top Track de su último lanzamiento (single, EP o álbum más reciente por release_date).
 * Si ambos coinciden (misma URI o mismo título normalizado), devuelve SOLO el Top Track histórico (1 canción).
 */
async function getArtistHistoricAndLatestTrackUris(
  artistId: string,
  token: string
): Promise<{ uris: string[]; artistName: string; trackTitles: string[] }> {
  const uris: string[] = [];
  const trackTitles: string[] = [];
  let artistName = '';
  let historicTrack: { uri: string; name: string } | null = null;

  // 1. Top Track histórico (#1 más escuchado)
  try {
    const res = await fetch(
      `https://api.spotify.com/v1/artists/${artistId}/top-tracks?market=AR`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      }
    );
    if (res.ok) {
      const data = await res.json();
      const tracks = Array.isArray(data?.tracks) ? data.tracks : [];
      const top = tracks.find((t: any) => t?.uri);
      if (top) {
        historicTrack = { uri: top.uri, name: top.name || 'Track' };
        uris.push(top.uri);
        trackTitles.push(historicTrack.name);
        if (top.artists?.[0]?.name) {
          artistName = top.artists[0].name;
        }
      }
    }
  } catch {}

  // 2. Top Track del último lanzamiento (single o álbum/EP más reciente)
  try {
    const albumsRes = await fetch(
      `https://api.spotify.com/v1/artists/${artistId}/albums?include_groups=single,album&market=AR&limit=10`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      }
    );
    if (albumsRes.ok) {
      const albumsData = await albumsRes.json();
      const albums = Array.isArray(albumsData?.items)
        ? albumsData.items.filter((a: any) => a?.id)
        : [];

      if (albums.length > 0) {
        albums.sort((a: any, b: any) =>
          normalizeReleaseDate(b.release_date).localeCompare(
            normalizeReleaseDate(a.release_date)
          )
        );
        const latestRelease = albums[0];
        const latestTop = await getAlbumMostPopularTrack(latestRelease.id, token);

        if (latestTop?.uri) {
          const sameUri = uris.includes(latestTop.uri);
          const sameTitle =
            Boolean(historicTrack?.name) &&
            normalizeTrackTitleKey(latestTop.name) ===
              normalizeTrackTitleKey(historicTrack?.name);

          if (!sameUri && !sameTitle) {
            uris.push(latestTop.uri);
            trackTitles.push(latestTop.name);
          }
        }
      }
    }
  } catch {}

  // 3. Fallback si el artista solo figura en colaboraciones (appears_on) y no devolvió nada arriba
  if (uris.length === 0) {
    const fallback = await getArtistTopTrackUris(artistId, token, 1);
    return fallback;
  }

  return { uris, artistName, trackTitles };
}

/**
 * Obtiene hasta `maxTracks` URIs (`spotify:track:...`) de un artista en Spotify
 */
async function getArtistTopTrackUris(
  artistId: string,
  token: string,
  maxTracks = 2
): Promise<{ uris: string[]; artistName: string; trackTitles: string[] }> {
  const uris: string[] = [];
  const trackTitles: string[] = [];
  let artistName = '';

  // 1. Intentar top-tracks oficial
  try {
    const res = await fetch(
      `https://api.spotify.com/v1/artists/${artistId}/top-tracks?market=AR`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      }
    );
    if (res.ok) {
      const data = await res.json();
      const tracks = Array.isArray(data?.tracks) ? data.tracks : [];
      for (const t of tracks.slice(0, maxTracks)) {
        if (t?.uri && !uris.includes(t.uri)) {
          uris.push(t.uri);
          trackTitles.push(t.name || 'Track');
          if (!artistName && t.artists?.[0]?.name) {
            artistName = t.artists[0].name;
          }
        }
      }
    }
  } catch {}

  // 2. Si top-tracks no devolvió resultados, buscar en su primer álbum / single
  if (uris.length === 0) {
    try {
      const albumsRes = await fetch(
        `https://api.spotify.com/v1/artists/${artistId}/albums?include_groups=album,single,appears_on&limit=3`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }
      );
      if (albumsRes.ok) {
        const albumsData = await albumsRes.json();
        const albums = Array.isArray(albumsData?.items) ? albumsData.items : [];
        for (const alb of albums) {
          if (uris.length >= maxTracks) break;
          const tracksRes = await fetch(
            `https://api.spotify.com/v1/albums/${alb.id}/tracks?limit=${maxTracks}`,
            {
              headers: { Authorization: `Bearer ${token}` },
              cache: 'no-store',
            }
          );
          if (tracksRes.ok) {
            const tracksData = await tracksRes.json();
            for (const tr of tracksData?.items || []) {
              if (tr?.uri && !uris.includes(tr.uri) && uris.length < maxTracks) {
                uris.push(tr.uri);
                trackTitles.push(tr.name || 'Track');
                if (!artistName && tr.artists?.[0]?.name) {
                  artistName = tr.artists[0].name;
                }
              }
            }
          }
        }
      }
    } catch {}
  }

  return { uris, artistName, trackTitles };
}

/**
 * Extrae las canciones de un álbum de Spotify (`spotify:track:...`)
 */
async function getAlbumTrackUris(
  albumId: string,
  token: string,
  maxTracks = 2
): Promise<{ uris: string[]; trackTitles: string[] }> {
  const uris: string[] = [];
  const trackTitles: string[] = [];
  try {
    const res = await fetch(
      `https://api.spotify.com/v1/albums/${albumId}/tracks?limit=${maxTracks}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      }
    );
    if (res.ok) {
      const data = await res.json();
      for (const tr of data?.items || []) {
        if (tr?.uri && !uris.includes(tr.uri) && uris.length < maxTracks) {
          uris.push(tr.uri);
          trackTitles.push(tr.name || 'Track');
        }
      }
    }
  } catch {}
  return { uris, trackTitles };
}

export interface PlaylistRotationSummary {
  success: boolean;
  rotatedAt: string;
  totalTracks: number;
  raulDomingoTracks: number;
  carlosYoelTracks: number;
  rotatedArtistsCount: number;
  artistsIncluded: string[];
  aiPlaylistTracks?: number;
  aiArtistsIncluded?: string[];
  aiPlaylistError?: string;
  error?: string;
}

export async function getLastRotationSummary(): Promise<{
  isConnected: boolean;
  connectedUser?: string;
  playlistId: string;
  lastRotation: PlaylistRotationSummary | null;
}> {
  const oauth = await getStoredSpotifyOAuth();
  let lastRotation: PlaylistRotationSummary | null = null;

  try {
    const pb = await getServerAdminPb();
    const rec = await pb
      .collection('site_settings')
      .getFirstListItem(`key="${ROTATION_LOG_KEY}"`, { requestKey: null });
    if (rec?.data) {
      lastRotation = typeof rec.data === 'string' ? JSON.parse(rec.data) : rec.data;
    }
  } catch {}

  return {
    isConnected: Boolean(oauth?.refreshToken),
    connectedUser: oauth?.connectedUser,
    playlistId: PLAYLIST_ID,
    lastRotation,
  };
}

/**
 * Ejecuta la rotación automática de la Playlist Oficial de GUTA MÚSICA:
 * 1. Pone en #1 Prioridad fija arriba de todo los temas de Raúl Domingo.
 * 2. Preserva e incluye a Carlos Yoel Moreno (excepción de amigo sin ficha en el sitio).
 * 3. Rota dinámicamente debajo a todos los artistas registrados y aprobados en GUTA que tengan tracks en Spotify.
 */
export async function rotateOfficialSpotifyPlaylist(): Promise<PlaylistRotationSummary> {
  const ownerToken = await getPlaylistOwnerAccessToken();
  const readToken = ownerToken || (await getSpotifyAccessToken());

  if (!ownerToken) {
    return {
      success: false,
      rotatedAt: new Date().toISOString(),
      totalTracks: 0,
      raulDomingoTracks: 0,
      carlosYoelTracks: 0,
      rotatedArtistsCount: 0,
      artistsIncluded: [],
      error:
        'Falta vincular por única vez la cuenta de Spotify dueña de la playlist en /admin/redes.',
    };
  }

  try {
    const pb = await getServerAdminPb();

    // 1. Leer los tracks actuales de la playlist para conservar cualquier track existente de Carlos Yoel Moreno
    const currentFriendUris: string[] = [];
    try {
      const plRes = await fetch(
        `https://api.spotify.com/v1/playlists/${PLAYLIST_ID}/items?market=AR&limit=100`,
        {
          headers: { Authorization: `Bearer ${ownerToken}` },
          cache: 'no-store',
        }
      );
      if (plRes.ok) {
        const plData = await plRes.json();
        for (const item of plData?.items || []) {
          const track = item?.item || item?.track;
          if (!track?.uri) continue;
          const artistNames: string[] = (track.artists || []).map((a: any) =>
            String(a?.name || '').toLowerCase()
          );
          if (
            artistNames.some(
              (n) => n.includes('carlos yoel moreno') || n.includes('carlos yoel')
            )
          ) {
            if (!currentFriendUris.includes(track.uri)) {
              currentFriendUris.push(track.uri);
            }
          }
        }
      }
    } catch {}

    // Si Carlos Yoel Moreno aún no estaba en los tracks actuales, buscarlo por nombre en Spotify
    if (currentFriendUris.length === 0 && readToken) {
      const friendArtist = await searchSpotifyArtist(PROTECTED_FRIEND_ARTIST_NAME);
      if (friendArtist?.id) {
        const friendTracks = await getArtistTopTrackUris(friendArtist.id, readToken, 2);
        for (const u of friendTracks.uris) {
          if (!currentFriendUris.includes(u)) currentFriendUris.push(u);
        }
      }
    }

    // 2. Obtener todos los artistas aprobados del sitio GUTA MÚSICA
    // Exclusión estricta: ningún artista declarado 'assisted' (IA Asistida) ni 'full_ai' (100% IA)
    // puede entrar en la Playlist Oficial "Top Artistas Emergentes"; van únicamente a la Playlist IA.
    const allArtists = await pb.collection('artists').getFullList<any>({
      requestKey: null,
    });
    const isPublishedOrApproved = (a: any) =>
      !a.status || a.status === 'approved' || a.status === 'published';

    const approvedArtists = allArtists.filter(
      (a) => isPublishedOrApproved(a) && !isAiPlaylistArtist(a)
    );
    const aiPlaylistArtists = allArtists.filter(
      (a) => isPublishedOrApproved(a) && isAiPlaylistArtist(a)
    );

    // 3. TOP 5 VIP (Artistas excepcionales excluidos del filtro compacto: rotan siempre en el Top 5)
    interface ArtistTrackBucket {
      artistName: string;
      uris: string[];
      vipKey?: string;
    }

    const vipArtistIds = new Set<string>();
    const vipBuckets: ArtistTrackBucket[] = [];
    let raulDomingoTracksCount = 0;
    let carlosYoelTracksCount = 0;

    for (const vip of TOP_FIVE_VIP_ARTISTS) {
      const record = approvedArtists.find((a) => {
        const k = normalizeArtistKey(a.stageName);
        return k === vip.key || k.includes(vip.key);
      });

      if (record?.id) {
        vipArtistIds.add(record.id);
      }

      const vipUris: string[] = [];
      const spUrl = (parseArtistSocials(record)?.spotify || '').trim();
      const artistId =
        extractSpotifyArtistId(spUrl) || vip.fallbackSpotifyId || '';
      const albumIdFromSocial = extractSpotifyAlbumId(spUrl);
      const trackIdFromSocial = extractSpotifyTrackId(spUrl);

      if (trackIdFromSocial) {
        vipUris.push(`spotify:track:${trackIdFromSocial}`);
      } else if (artistId && readToken) {
        const top = await getArtistTopTrackUris(artistId, readToken, vip.maxTracks);
        for (const u of top.uris) {
          if (!vipUris.includes(u)) vipUris.push(u);
        }
      } else if (albumIdFromSocial && readToken) {
        const alb = await getAlbumTrackUris(albumIdFromSocial, readToken, vip.maxTracks);
        for (const u of alb.uris) {
          if (!vipUris.includes(u)) vipUris.push(u);
        }
      }

      // Complementar con discografía cargada en PocketBase si aún no alcanzó maxTracks
      if (record && Array.isArray(record.discography) && readToken && vipUris.length < vip.maxTracks) {
        for (const disc of record.discography) {
          if (vipUris.length >= vip.maxTracks) break;
          const dUrl = disc?.spotifyUrl || '';
          const dTrk = extractSpotifyTrackId(dUrl);
          const dAlb = extractSpotifyAlbumId(dUrl);
          const dArt = extractSpotifyArtistId(dUrl);
          if (dTrk) {
            const uri = `spotify:track:${dTrk}`;
            if (!vipUris.includes(uri)) vipUris.push(uri);
          } else if (dAlb) {
            const albTracks = await getAlbumTrackUris(dAlb, readToken, vip.maxTracks - vipUris.length);
            for (const u of albTracks.uris) {
              if (!vipUris.includes(u) && vipUris.length < vip.maxTracks) vipUris.push(u);
            }
          } else if (dArt) {
            const top = await getArtistTopTrackUris(dArt, readToken, vip.maxTracks - vipUris.length);
            for (const u of top.uris) {
              if (!vipUris.includes(u) && vipUris.length < vip.maxTracks) vipUris.push(u);
            }
          }
        }
      }

      // Fallback para Carlos Yoel Moreno desde tracks actuales de la playlist o búsqueda en Spotify
      if (vip.key === 'carlos yoel moreno' && vipUris.length === 0 && currentFriendUris.length > 0) {
        for (const u of currentFriendUris.slice(0, vip.maxTracks)) {
          if (!vipUris.includes(u)) vipUris.push(u);
        }
      }

      // Fallback general por nombre en Spotify si un VIP no tenía link cargado
      if (vipUris.length === 0 && readToken) {
        const found = await searchSpotifyArtist(record?.stageName || vip.label).catch(() => null);
        if (found?.id) {
          const top = await getArtistTopTrackUris(found.id, readToken, vip.maxTracks);
          for (const u of top.uris) {
            if (!vipUris.includes(u)) vipUris.push(u);
          }
        }
      }

      if (vip.key === 'raul domingo') raulDomingoTracksCount = vipUris.length;
      if (vip.key === 'carlos yoel moreno') carlosYoelTracksCount = vipUris.length;

      if (vipUris.length > 0) {
        vipBuckets.push({
          artistName: record?.stageName || vip.label,
          uris: vipUris.slice(0, vip.maxTracks),
          vipKey: vip.key,
        });
      }
    }

    // 4. Recolectar tracks de los demás artistas emergentes (filtro compacto: Top Track histórico + Top Track último lanzamiento)
    const otherArtistBuckets: ArtistTrackBucket[] = [];

    for (const art of approvedArtists) {
      if (vipArtistIds.has(art.id)) continue;

      const spUrl = (art.socials?.spotify || '').trim();
      const artistId = extractSpotifyArtistId(spUrl);
      const albumIdFromSocial = extractSpotifyAlbumId(spUrl);
      const trackIdFromSocial = extractSpotifyTrackId(spUrl);

      const bucketUris: string[] = [];

      if (trackIdFromSocial) {
        bucketUris.push(`spotify:track:${trackIdFromSocial}`);
      } else if (artistId && readToken) {
        const curated = await getArtistHistoricAndLatestTrackUris(artistId, readToken);
        for (const u of curated.uris) {
          if (!bucketUris.includes(u)) bucketUris.push(u);
        }
      } else if (albumIdFromSocial && readToken) {
        const albTop = await getAlbumMostPopularTrack(albumIdFromSocial, readToken);
        if (albTop?.uri && !bucketUris.includes(albTop.uri)) {
          bucketUris.push(albTop.uri);
        }
      }

      // Si no tenía tracks desde socials.spotify, revisar si tiene spotifyUrl en su discografía
      if (bucketUris.length === 0 && Array.isArray(art.discography) && readToken) {
        for (const d of art.discography) {
          if (bucketUris.length >= 2) break;
          const dUrl = d?.spotifyUrl || '';
          const dTrk = extractSpotifyTrackId(dUrl);
          const dAlb = extractSpotifyAlbumId(dUrl);
          const dArt = extractSpotifyArtistId(dUrl);
          if (dTrk) {
            const u = `spotify:track:${dTrk}`;
            if (!bucketUris.includes(u)) bucketUris.push(u);
          } else if (dAlb) {
            const albTop = await getAlbumMostPopularTrack(dAlb, readToken);
            if (albTop?.uri && !bucketUris.includes(albTop.uri)) {
              bucketUris.push(albTop.uri);
            }
          } else if (dArt) {
            const curated = await getArtistHistoricAndLatestTrackUris(dArt, readToken);
            for (const u of curated.uris) {
              if (!bucketUris.includes(u)) bucketUris.push(u);
            }
          }
        }
      }

      if (bucketUris.length > 0) {
        otherArtistBuckets.push({
          artistName: art.stageName || 'Artista GUTA',
          uris: bucketUris,
        });
      }
    }

    // 5. Rotar el orden tanto del Top 5 VIP como del resto de los artistas registrados
    let rotationStep = 0;
    try {
      const prevRec = await pb
        .collection('site_settings')
        .getFirstListItem(`key="${ROTATION_LOG_KEY}"`, { requestKey: null });
      const prevData =
        typeof prevRec?.data === 'string' ? JSON.parse(prevRec.data) : prevRec?.data;
      rotationStep = (Number(prevData?.rotationStep) || 0) + 1;
    } catch {}

    const rotatedVipBuckets: ArtistTrackBucket[] = [];
    if (vipBuckets.length > 0) {
      const vipOffset = rotationStep % vipBuckets.length;
      for (let i = 0; i < vipBuckets.length; i++) {
        rotatedVipBuckets.push(vipBuckets[(i + vipOffset) % vipBuckets.length]);
      }
    }

    const count = otherArtistBuckets.length;
    const rotatedBuckets: ArtistTrackBucket[] = [];
    if (count > 0) {
      const offset = rotationStep % count;
      for (let i = 0; i < count; i++) {
        rotatedBuckets.push(otherArtistBuckets[(i + offset) % count]);
      }
    }

    // Construir lista final de URIs:
    // - Posiciones #1 a #5: Ronda 1 del Top 5 VIP (Raúl Domingo, Carlos Yoel Moreno, Tupay, Cecilia Camacho, Ana Rodrigo rotando)
    // - Ronda 1 de Emergentes: Top Track histórico de cada artista emergente rotado
    // - Ronda 2 de Top 5 VIP: Segundo tema de cada artista VIP
    // - Ronda 2 de Emergentes: Top Track del último lanzamiento (solo si difiere del histórico)
    // - Ronda 3 de Top 5 VIP: Tercer tema de cada artista VIP (si tiene)
    const finalUris: string[] = [];

    for (const v of rotatedVipBuckets) {
      if (v.uris[0] && !finalUris.includes(v.uris[0])) {
        finalUris.push(v.uris[0]);
      }
    }

    // Ronda 1: Tema principal histórico de cada artista emergente en el nuevo orden rotado
    for (const b of rotatedBuckets) {
      if (b.uris[0] && !finalUris.includes(b.uris[0])) {
        finalUris.push(b.uris[0]);
      }
    }

    // Ronda 2 VIP: Segundo tema de los artistas excepcionales
    for (const v of rotatedVipBuckets) {
      if (v.uris[1] && !finalUris.includes(v.uris[1])) {
        finalUris.push(v.uris[1]);
      }
    }

    // Ronda 2 Emergentes: Top Track del último lanzamiento (si difiere del histórico)
    for (const b of rotatedBuckets) {
      if (b.uris[1] && !finalUris.includes(b.uris[1])) {
        finalUris.push(b.uris[1]);
      }
    }

    // Ronda 3 VIP: Tercer tema de los artistas excepcionales
    for (const v of rotatedVipBuckets) {
      if (v.uris[2] && !finalUris.includes(v.uris[2])) {
        finalUris.push(v.uris[2]);
      }
    }

    // Spotify permite hasta 100 tracks por petición PUT
    const cappedUris = finalUris.slice(0, 100);

    if (cappedUris.length === 0) {
      return {
        success: false,
        rotatedAt: new Date().toISOString(),
        totalTracks: 0,
        raulDomingoTracks: 0,
        carlosYoelTracks: 0,
        rotatedArtistsCount: 0,
        artistsIncluded: [],
        error: 'No se encontraron tracks de Spotify para actualizar la playlist.',
      };
    }

    // 6. Actualizar la Playlist Oficial en Spotify (PUT /items reemplaza el orden con la nueva rotación)
    const putRes = await fetch(
      `https://api.spotify.com/v1/playlists/${PLAYLIST_ID}/items`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          uris: cappedUris,
        }),
        cache: 'no-store',
      }
    );

    if (!putRes.ok) {
      const errText = await putRes.text();
      throw new Error(`Spotify API respondió ${putRes.status}: ${errText}`);
    }

    // 7. Sincronizar también la Playlist Música IA (5HNrQyuCMkysSsDhyY5yza) con los tracks de artistas IA
    let aiPlaylistTracks = 0;
    const aiArtistsIncluded: string[] = [];
    let aiPlaylistError: string | undefined;
    try {
      const aiUris: string[] = [];
      for (const art of aiPlaylistArtists) {
        const spUrl = (art.socials?.spotify || '').trim();
        const artistId = extractSpotifyArtistId(spUrl);
        const albumIdFromSocial = extractSpotifyAlbumId(spUrl);
        const trackIdFromSocial = extractSpotifyTrackId(spUrl);
        const bucketUris: string[] = [];

        if (trackIdFromSocial) {
          bucketUris.push(`spotify:track:${trackIdFromSocial}`);
        } else if (artistId && readToken) {
          const top = await getArtistTopTrackUris(artistId, readToken, 2);
          for (const u of top.uris) {
            if (!bucketUris.includes(u)) bucketUris.push(u);
          }
        } else if (albumIdFromSocial && readToken) {
          const alb = await getAlbumTrackUris(albumIdFromSocial, readToken, 2);
          for (const u of alb.uris) {
            if (!bucketUris.includes(u)) bucketUris.push(u);
          }
        }

        if (bucketUris.length === 0 && Array.isArray(art.discography) && readToken) {
          for (const d of art.discography) {
            if (bucketUris.length >= 2) break;
            const dUrl = d?.spotifyUrl || '';
            const dTrk = extractSpotifyTrackId(dUrl);
            const dAlb = extractSpotifyAlbumId(dUrl);
            const dArt = extractSpotifyArtistId(dUrl);
            if (dTrk) {
              const u = `spotify:track:${dTrk}`;
              if (!bucketUris.includes(u)) bucketUris.push(u);
            } else if (dAlb) {
              const alb = await getAlbumTrackUris(dAlb, readToken, 2);
              for (const u of alb.uris) {
                if (!bucketUris.includes(u)) bucketUris.push(u);
              }
            } else if (dArt) {
              const top = await getArtistTopTrackUris(dArt, readToken, 2);
              for (const u of top.uris) {
                if (!bucketUris.includes(u)) bucketUris.push(u);
              }
            }
          }
        }

        // Fallback: si no tenía link de Spotify cargado en la ficha, buscar por nombre en Spotify
        if (bucketUris.length === 0 && art.stageName && readToken) {
          const found = await searchSpotifyArtist(art.stageName).catch(() => null);
          if (found?.id) {
            const top = await getArtistTopTrackUris(found.id, readToken, 2);
            for (const u of top.uris) {
              if (!bucketUris.includes(u)) bucketUris.push(u);
            }
          }
        }

        if (bucketUris.length > 0) {
          aiArtistsIncluded.push(art.stageName || 'Proyecto IA');
          for (const u of bucketUris) {
            if (!aiUris.includes(u)) aiUris.push(u);
          }
        }
      }

      if (aiUris.length > 0) {
        const aiPutRes = await fetch(
          `https://api.spotify.com/v1/playlists/${AI_PLAYLIST_ID}/items`,
          {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${ownerToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ uris: aiUris.slice(0, 100) }),
            cache: 'no-store',
          }
        );
        if (aiPutRes.ok) {
          aiPlaylistTracks = Math.min(aiUris.length, 100);
        } else {
          const errTxt = await aiPutRes.text();
          aiPlaylistError = `Spotify respondió ${aiPutRes.status} al actualizar Playlist IA: ${errTxt.slice(0, 160)}`;
          console.warn('⚠️ No se pudo actualizar Playlist Música IA:', aiPutRes.status, errTxt);
        }
      } else {
        aiPlaylistError = `No se encontraron tracks en Spotify para los ${aiPlaylistArtists.length} artistas IA.`;
      }
    } catch (aiErr: any) {
      aiPlaylistError = aiErr?.message || 'Error desconocido sincronizando Playlist IA';
      console.warn('⚠️ Error sincronizando Playlist Música IA:', aiErr?.message);
    }

    const artistsIncluded = [
      ...rotatedVipBuckets.map((v, idx) => `${v.artistName} (Top #${idx + 1})`),
      ...rotatedBuckets.map((b) => b.artistName),
    ];

    const summary: PlaylistRotationSummary & { rotationStep?: number } = {
      success: true,
      rotatedAt: new Date().toISOString(),
      totalTracks: cappedUris.length,
      raulDomingoTracks: raulDomingoTracksCount,
      carlosYoelTracks: carlosYoelTracksCount,
      rotatedArtistsCount: artistsIncluded.length,
      artistsIncluded,
      aiPlaylistTracks,
      aiArtistsIncluded,
      aiPlaylistError,
      rotationStep,
    };

    // Guardar registro de rotación en PocketBase
    try {
      let existingLog: any = null;
      try {
        existingLog = await pb
          .collection('site_settings')
          .getFirstListItem(`key="${ROTATION_LOG_KEY}"`, { requestKey: null });
      } catch {}

      const logPayload = {
        key: ROTATION_LOG_KEY,
        data: JSON.stringify(summary),
      };

      if (existingLog?.id) {
        await pb
          .collection('site_settings')
          .update(existingLog.id, logPayload, { requestKey: null });
      } else {
        await pb.collection('site_settings').create(logPayload, { requestKey: null });
      }
    } catch {}

    return summary;
  } catch (err: any) {
    console.error('❌ Error rotando Playlist Oficial de Spotify:', err?.message);
    return {
      success: false,
      rotatedAt: new Date().toISOString(),
      totalTracks: 0,
      raulDomingoTracks: 0,
      carlosYoelTracks: 0,
      rotatedArtistsCount: 0,
      artistsIncluded: [],
      error: err?.message || 'Error al actualizar playlist en Spotify',
    };
  }
}
