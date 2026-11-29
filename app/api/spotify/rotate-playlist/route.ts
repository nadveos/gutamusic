import { NextResponse } from 'next/server';
import {
  getLastRotationSummary,
  rotateOfficialSpotifyPlaylist,
  getSpotifyRedirectUri,
} from '@/lib/services/spotifyPlaylistRotationService';

export const dynamic = 'force-dynamic';

/**
 * GET /api/spotify/rotate-playlist
 * Devuelve el estado de conexión OAuth y el resumen de la última rotación de la Playlist Oficial
 */
export async function GET() {
  const status = await getLastRotationSummary();
  const lr = status.lastRotation;
  const lastRotationSummary = lr
    ? `${lr.totalTracks} canciones (${lr.raulDomingoTracks} de Raúl Domingo #1 + ${lr.rotatedArtistsCount} artistas GUTA + ${lr.carlosYoelTracks} de Carlos Yoel Moreno)${
        lr.rotatedAt ? ` · ${new Date(lr.rotatedAt).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}` : ''
      }`
    : undefined;

  return NextResponse.json({
    success: true,
    connected: status.isConnected,
    redirectUri: getSpotifyRedirectUri(),
    lastRotationAt: lr?.rotatedAt,
    lastRotationSummary,
    lastArtistsOrder: lr?.artistsIncluded || [],
    ...status,
  });
}

/**
 * POST /api/spotify/rotate-playlist
 * Dispara manualmente o vía cron la rotación de artistas en la Playlist Oficial de Spotify
 */
export async function POST() {
  const result = await rotateOfficialSpotifyPlaylist();
  return NextResponse.json(result, { status: result.success ? 200 : 400 });
}
