'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Artist } from '../../../lib/types';
import { getVideoEmbedUrl } from '../../../lib/videoUtils';
import {
  MapPin,
  Calendar,
  Disc3,
  Video,
  Newspaper,
  ExternalLink,
  Play,
  Ticket,
  Music,
} from 'lucide-react';
import { LikeButton } from '../../../components/LikeButton';
import { ShareButton } from '../../../components/ShareButton';
import { ArtistImage } from '../../../components/ArtistImage';

interface ArtistProfileClientProps {
  artist: Artist;
}

export const ArtistProfileClient: React.FC<ArtistProfileClientProps> = ({ artist }) => {
  const isTikTokVideo = (vid: { platform?: string; url?: string; embedUrl?: string }) =>
    vid.platform === 'tiktok' ||
    (vid.url || '').toLowerCase().includes('tiktok.com') ||
    (vid.embedUrl || '').toLowerCase().includes('tiktok.com');

  const firstEmbeddableVideo =
    artist.videos.find((v) => !isTikTokVideo(v) && Boolean(getVideoEmbedUrl(v.embedUrl || v.url, v.platform))) ||
    null;

  const [activeTab, setActiveTab] = useState<'bio' | 'videos' | 'discografia' | 'prensa'>('bio');
  const [activeVideo, setActiveVideo] = useState(firstEmbeddableVideo);
  const activeVideoEmbed = activeVideo
    ? getVideoEmbedUrl(activeVideo.embedUrl || activeVideo.url, activeVideo.platform)
    : '';

  const spotifyEmbed = React.useMemo(() => {
    const parseSpotifyTarget = (raw?: string | null) => {
      const value = (raw || '').trim();
      if (!value) return null;

      // Descartar URLs genéricas sin identificador
      if (
        value === 'https://spotify.com' ||
        value === 'https://spotify.com/' ||
        value === 'https://open.spotify.com' ||
        value === 'https://open.spotify.com/'
      ) {
        return null;
      }

      const artistMatch = value.match(/(?:artist\/|spotify:artist:)([a-zA-Z0-9]{22})/);
      if (artistMatch) {
        return {
          type: 'artist' as const,
          id: artistMatch[1],
          embedUrl: `https://open.spotify.com/embed/artist/${artistMatch[1]}?utm_source=generator&theme=0`,
          externalUrl: `https://open.spotify.com/artist/${artistMatch[1]}`,
        };
      }

      const albumMatch = value.match(/(?:album\/|spotify:album:)([a-zA-Z0-9]{22})/);
      if (albumMatch) {
        return {
          type: 'album' as const,
          id: albumMatch[1],
          embedUrl: `https://open.spotify.com/embed/album/${albumMatch[1]}?utm_source=generator&theme=0`,
          externalUrl: `https://open.spotify.com/album/${albumMatch[1]}`,
        };
      }

      const trackMatch = value.match(/(?:track\/|spotify:track:)([a-zA-Z0-9]{22})/);
      if (trackMatch) {
        return {
          type: 'track' as const,
          id: trackMatch[1],
          embedUrl: `https://open.spotify.com/embed/track/${trackMatch[1]}?utm_source=generator&theme=0`,
          externalUrl: `https://open.spotify.com/track/${trackMatch[1]}`,
        };
      }

      if (/^[a-zA-Z0-9]{22}$/.test(value)) {
        return {
          type: 'artist' as const,
          id: value,
          embedUrl: `https://open.spotify.com/embed/artist/${value}?utm_source=generator&theme=0`,
          externalUrl: `https://open.spotify.com/artist/${value}`,
        };
      }

      return null;
    };

    // 1. Priorizar socials.spotify
    const fromSocial = parseSpotifyTarget(artist.socials?.spotify);
    if (fromSocial) return fromSocial;

    // 2. Respaldo: buscar enlace de Spotify en la discografía del artista
    for (const disc of artist.discography || []) {
      const fromDisc = parseSpotifyTarget(disc?.spotifyUrl);
      if (fromDisc) return fromDisc;
    }

    return null;
  }, [artist.socials?.spotify, artist.discography]);

  return (
    <div className="space-y-8">
      {/* 1. Artist Header Hero */}
      <section className="relative rounded-2xl overflow-hidden natural-card p-6 sm:p-8">
        {/* Background Banner */}
        <div className="absolute inset-0 z-0 bg-[#0c0d10]">
          <ArtistImage
            src={
              artist.bannerUrl && !artist.bannerUrl.startsWith('/brand/guta-musica-')
                ? artist.bannerUrl
                : artist.photoUrl
            }
            alt={artist.stageName}
            variant="banner"
            sizes="100vw"
            priority
            className="object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1e1f24] via-[#1e1f24]/85 to-transparent" />
        </div>

        {/* Profile Card Header */}
        <div className="relative z-10 flex flex-col md:flex-row items-center md:items-end gap-6">
          {/* Avatar / Main Photo */}
          <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-xl overflow-hidden border border-[#3c3f4c] flex-shrink-0 bg-[#0c0d10]">
            <ArtistImage
              src={artist.photoUrl}
              alt={artist.stageName}
              variant="avatar"
              sizes="(max-width: 640px) 128px, 160px"
              className="object-cover"
            />
          </div>

          {/* Identity & Badges */}
          <div className="space-y-2 text-center md:text-left flex-1">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              {artist.aiLevel === 'assisted' && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-[#231e36] text-[#c4b5fd] border border-[#7c3aed]/50">
                  ✨ AI-Assisted
                </span>
              )}
              {artist.aiLevel === 'full_ai' && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-[#142530] text-[#67e8f9] border border-[#06b6d4]/50">
                  🤖 Proyecto 100% IA
                </span>
              )}
              {artist.genres.map((g) => (
                <span key={g} className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-sand-soft">
                  {g}
                </span>
              ))}
              <div className="flex items-center gap-1 text-xs text-[#aba79e] bg-[#24252c] px-2.5 py-0.5 rounded border border-[#31333d]">
                <MapPin className="w-3 h-3 text-[#d97d64]" />
                <span>{artist.province ? `${artist.province}, ${artist.country || 'Argentina'}` : (artist.country || 'Argentina')}</span>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black text-[#f3f1ec] leading-tight">
              {artist.stageName}
            </h1>

            {artist.quotes && (
              <p className="text-xs sm:text-sm text-[#e6cca0] italic font-serif">
                {artist.quotes}
              </p>
            )}

            {/* Actions & Social Links */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-2">
              <LikeButton
                artistId={artist.id}
                artistSlug={artist.slug}
                initialLikesCount={artist.likesCount || 0}
              />

              <ShareButton
                title={`${artist.stageName} | GUTA MÚSICA`}
                text={`Descubrí la música, videos y discografía de ${artist.stageName} en GUTA MÚSICA.`}
              />

              {artist.discography.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('discografia')}
                  className="px-2.5 py-1.5 rounded-xl bg-[#e6cca0]/10 hover:bg-[#e6cca0]/20 text-[#e6cca0] border border-[#e6cca0]/30 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Disc3 className="w-3.5 h-3.5 text-[#d97d64]" />
                  <span>Discografía ({artist.discography.length})</span>
                </button>
              )}

              {artist.socials?.spotify && artist.socials.spotify.trim() && !['https://spotify.com', 'https://spotify.com/'].includes(artist.socials.spotify.trim()) && (
                <a
                  href={artist.socials.spotify}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-[#24252c] hover:bg-[#2e303b] text-[#93a887] border border-[#31333d] text-xs font-medium flex items-center gap-1 transition-colors"
                >
                  <span>Spotify</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {artist.socials?.youtube && artist.socials.youtube.trim() && !['https://youtube.com', 'https://youtube.com/'].includes(artist.socials.youtube.trim()) && (
                <a
                  href={artist.socials.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-[#24252c] hover:bg-[#2e303b] text-[#d97d64] border border-[#31333d] text-xs font-medium flex items-center gap-1 transition-colors"
                >
                  <span>YouTube</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {artist.socials?.instagram && artist.socials.instagram.trim() && !['https://instagram.com', 'https://instagram.com/'].includes(artist.socials.instagram.trim()) && (
                <a
                  href={artist.socials.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-[#24252c] hover:bg-[#2e303b] text-[#e6cca0] border border-[#31333d] text-xs font-medium flex items-center gap-1 transition-colors"
                >
                  <span>Instagram</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {artist.socials?.tiktok && artist.socials.tiktok.trim() && !['https://tiktok.com', 'https://tiktok.com/'].includes(artist.socials.tiktok.trim()) && (
                <a
                  href={artist.socials.tiktok}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-[#24252c] hover:bg-[#2e303b] text-[#8fa1b3] border border-[#31333d] text-xs font-medium flex items-center gap-1 transition-colors"
                >
                  <span>TikTok</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Navigation Tabs */}
      <div className="flex border-b border-[#2d2f38] gap-1 sm:gap-2 overflow-x-auto pb-2 text-xs font-semibold">
        {[
          { key: 'bio', label: 'Biografía & Reseña', icon: Music },
          { key: 'videos', label: `Videos & Lives (${artist.videos.length})`, icon: Video },
          { key: 'discografia', label: `Discografía (${artist.discography.length})`, icon: Disc3 },
          { key: 'prensa', label: `Notas & Prensa (${artist.press.length})`, icon: Newspaper },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#d97d64] text-[#151618] font-bold'
                  : 'text-[#aba79e] hover:text-[#f3f1ec] hover:bg-[#24252c]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3. Tab Contents */}

      {/* Tab: BIO */}
      {activeTab === 'bio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 natural-card p-6 rounded-2xl space-y-4">
            <h2 className="text-xl font-bold text-[#f3f1ec]">Trayectoria & Propuesta Musical</h2>
            <p className="text-[#aba79e] leading-relaxed whitespace-pre-line text-xs sm:text-sm">
              {artist.bio}
            </p>

            {artist.gallery.length > 0 && (
              <div className="space-y-2.5 pt-3 border-t border-[#2a2c35]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e6cca0]">
                  Galería Fotográfica
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {artist.gallery.map((img, idx) => (
                    <div key={idx} className="relative aspect-video rounded-lg overflow-hidden border border-[#31333d]">
                      <Image src={img} alt={`${artist.stageName} ${idx}`} fill sizes="(max-width: 640px) 50vw, 33vw" className="object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar Info */}
          <div className="lg:col-span-4 space-y-4">
            {/* Quick Details */}
            <div className="natural-card p-5 rounded-2xl space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e6cca0]">
                Ficha Técnica
              </h3>
              <div className="space-y-2 text-xs text-[#aba79e]">
                <div className="flex justify-between border-b border-[#2a2c35] pb-1.5">
                  <span className="text-[#8c887f]">Origen</span>
                  <span className="font-medium text-[#f3f1ec]">
                    {artist.province ? `${artist.province}, ${artist.country || 'Argentina'}` : (artist.country || 'Argentina')}
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#2a2c35] pb-1.5">
                  <span className="text-[#8c887f]">Géneros</span>
                  <span className="font-medium text-[#f3f1ec]">{artist.genres.join(', ')}</span>
                </div>
                <div className="flex justify-between border-b border-[#2a2c35] pb-1.5">
                  <span className="text-[#8c887f]">Incorporación</span>
                  <span className="font-medium text-[#f3f1ec]">{artist.createdDate || 'Agosto 2026'}</span>
                </div>
              </div>
            </div>

            {/* Latest Release / Último Lanzamiento */}
            {artist.discography.length > 0 && (
              <div className="natural-card p-5 rounded-2xl border border-[#3d3835] space-y-3 bg-[#1e1f25]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sand-soft uppercase tracking-wide flex items-center gap-1.5 text-[#e6cca0]">
                    <Disc3 className="w-3 h-3 text-[#d97d64]" />
                    Último Lanzamiento
                  </span>
                  <button
                    onClick={() => setActiveTab('discografia')}
                    className="text-[11px] font-semibold text-[#d97d64] hover:underline cursor-pointer"
                  >
                    Ver todos ({artist.discography.length})
                  </button>
                </div>

                <div className="flex items-center gap-3.5 pt-1">
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-[#151618] border border-[#31333d] flex-shrink-0">
                    {artist.discography[0].coverUrl ? (
                      <Image
                        src={artist.discography[0].coverUrl}
                        alt={artist.discography[0].title}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#d97d64] bg-[#22242c]">
                        <Disc3 className="w-7 h-7 opacity-70" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="text-[10px] text-[#aba79e] font-mono block uppercase">
                      {artist.discography[0].type} • {artist.discography[0].year}
                    </span>
                    <h4 className="text-sm font-bold text-[#f3f1ec] truncate">
                      {artist.discography[0].title}
                    </h4>
                    {artist.discography[0].tracksCount && (
                      <p className="text-[11px] text-[#8c887f]">
                        {artist.discography[0].tracksCount} temas
                      </p>
                    )}
                  </div>
                </div>

                {artist.discography[0].spotifyUrl && (
                  <a
                    href={artist.discography[0].spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg bg-[#24252c] hover:bg-[#2e303b] text-[#93a887] text-xs font-semibold border border-[#31333d] transition-colors"
                  >
                    <span>Escuchar en Spotify</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {/* Recuadro Oficial de Spotify: Top Canciones / Lanzamiento */}
            {spotifyEmbed ? (
              <div className="natural-card p-4 sm:p-5 rounded-2xl border border-[#2e3039] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#1db954]/15 border border-[#1db954]/30 flex items-center justify-center text-[#1db954] shadow-xs">
                      <Disc3 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#f3f1ec]">
                        {spotifyEmbed.type === 'artist'
                          ? 'Top Canciones en Spotify'
                          : 'Escuchar en Spotify'}
                      </h4>
                      <p className="text-[10px] text-[#8c887f]">
                        {spotifyEmbed.type === 'artist'
                          ? `Las más escuchadas de ${artist.stageName}`
                          : `Música destacada de ${artist.stageName}`}
                      </p>
                    </div>
                  </div>

                  <a
                    href={spotifyEmbed.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-0.5 rounded-lg bg-[#1db954]/10 hover:bg-[#1db954]/20 border border-[#1db954]/30 text-[#1db954] text-[10px] font-bold flex items-center gap-1 transition-colors"
                  >
                    <span>{spotifyEmbed.type === 'artist' ? 'Perfil' : 'Abrir'}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>

                {artist.monthlyListeners &&
                  artist.monthlyListeners.trim() !== '0' &&
                  !artist.monthlyListeners.trim().startsWith('0 ') && (
                    <div className="p-2.5 rounded-xl bg-[#1db954]/10 border border-[#1db954]/25 flex items-center justify-between text-xs">
                      <span className="text-[11px] text-[#aba79e] font-medium flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#1db954] animate-pulse" />
                        <span>Oyentes Mensuales:</span>
                      </span>
                      <span className="text-xs font-bold text-[#1db954]">
                        {artist.monthlyListeners}
                      </span>
                    </div>
                  )}

                <div
                  id="guta-spotify-artist-slot"
                  data-guta-spotify-slot="true"
                  data-spotify-url={spotifyEmbed.embedUrl}
                  data-spotify-title={`Escuchando a ${artist.stageName}`}
                  className="rounded-xl overflow-hidden bg-black/60 border border-[#2b2d38] shadow-inner h-[352px] w-full"
                />
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Tab: VIDEOS */}
      {activeTab === 'videos' && (
        <div className="space-y-5">
          {activeVideo && activeVideoEmbed && (
            <div className="natural-card p-4 sm:p-5 rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#93a887] truncate">
                  Reproductor Principal {activeVideo.title ? `• ${activeVideo.title}` : ''}
                </span>
                {activeVideo.url && (
                  <a
                    href={activeVideo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#e6cca0] hover:text-[#f3f1ec] shrink-0"
                  >
                    <span>Abrir en YouTube</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-[#2d2f38]">
                <iframe
                  key={activeVideoEmbed}
                  src={activeVideoEmbed}
                  title={activeVideo.title || 'Video Player'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          )}

          {artist.videos.length === 0 ? (
            <p className="text-[#8c887f] text-xs italic py-4">No hay videos ni sesiones cargadas aún para este artista.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {artist.videos.map((vid) => {
                const isTikTok = isTikTokVideo(vid);
                const cardInner = (
                  <>
                    <div className="relative aspect-video rounded-lg overflow-hidden bg-[#0c0d10]">
                      <Image
                        src={vid.thumbnailUrl || '/brand/guta-musica-logo.png'}
                        alt={vid.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className={
                          !vid.thumbnailUrl || vid.thumbnailUrl.startsWith('/brand/guta-musica-')
                            ? 'object-contain p-5 bg-[#0c0d10]'
                            : 'object-cover'
                        }
                      />
                      <div className="absolute top-2 left-2 z-10">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border backdrop-blur-xs ${
                            isTikTok
                              ? 'bg-[#14151a]/90 text-[#67e8f9] border-[#25f4ee]/40'
                              : 'bg-[#14151a]/90 text-[#f3f1ec] border-[#3c3f4c]'
                          }`}
                        >
                          {isTikTok ? 'TikTok' : 'YouTube'}
                        </span>
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-9 h-9 rounded-full bg-[#d97d64] text-[#151618] flex items-center justify-center shadow-md">
                          {isTikTok ? (
                            <ExternalLink className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4 fill-[#151618] ml-0.5" />
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-semibold uppercase text-[#e6cca0]">
                          {isTikTok ? 'Ver en TikTok' : vid.type}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-[#f3f1ec] line-clamp-2">
                          {vid.title}
                        </h4>
                      </div>
                      {isTikTok && (
                        <ExternalLink className="w-3.5 h-3.5 text-[#aba79e] shrink-0 mt-1" />
                      )}
                    </div>
                  </>
                );

                if (isTikTok) {
                  return (
                    <a
                      key={vid.id}
                      href={vid.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="natural-card rounded-xl overflow-hidden p-3.5 space-y-2.5 cursor-pointer hover:border-[#25f4ee]/50 transition-colors block"
                    >
                      {cardInner}
                    </a>
                  );
                }

                return (
                  <div
                    key={vid.id}
                    className={`natural-card rounded-xl overflow-hidden p-3.5 space-y-2.5 cursor-pointer hover:border-[#464956] transition-colors ${
                      activeVideo?.id === vid.id ? 'border-[#d97d64]/60' : ''
                    }`}
                    onClick={() => setActiveVideo(vid)}
                  >
                    {cardInner}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab: DISCOGRAFÍA */}
      {activeTab === 'discografia' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {artist.discography.length > 0 ? (
            artist.discography.map((disc) => {
              const typeLabels: Record<string, string> = {
                single: 'Single',
                ep: 'EP',
                album: 'Álbum',
                live_album: 'Álbum en Vivo',
              };
              return (
                <div key={disc.id} className="natural-card rounded-xl p-4 space-y-3 flex flex-col justify-between">
                  <div className="relative aspect-square rounded-lg overflow-hidden bg-[#18191d] border border-[#2d2f38]">
                    {disc.coverUrl ? (
                      <Image
                        src={disc.coverUrl}
                        alt={disc.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#d97d64] bg-[#202228]">
                        <Disc3 className="w-12 h-12 opacity-60" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#24252c] text-[#e6cca0]">
                      {typeLabels[disc.type] || disc.type} • {disc.year}
                    </span>
                    <h4 className="text-base font-bold text-[#f3f1ec]">{disc.title}</h4>
                    {disc.tracksCount && (
                      <p className="text-xs text-[#8c887f]">{disc.tracksCount} canciones</p>
                    )}
                  </div>
                  {disc.spotifyUrl && (
                    <a
                      href={disc.spotifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-[#24252c] hover:bg-[#2e303b] text-[#93a887] font-semibold text-xs border border-[#31333d] transition-colors"
                    >
                      <span>Escuchar en Spotify</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              );
            })
          ) : (
            <p className="text-[#8c887f] text-xs italic py-4">No hay lanzamientos cargados aún para este artista.</p>
          )}
        </div>
      )}


      {/* Tab: PRENSA */}
      {activeTab === 'prensa' && (
        <div className="space-y-4 max-w-3xl">
          {artist.press.length > 0 ? (
            artist.press.map((item) => (
              <div
                key={item.id}
                className="natural-card p-5 sm:p-6 rounded-2xl space-y-3 border border-[#2d2f38] hover:border-[#464956] transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8c887f]">
                  <span className="font-semibold text-[#e6cca0] px-2.5 py-1 rounded bg-[#24252c] border border-[#31333d]">
                    {item.medium}
                  </span>
                  <span className="flex items-center gap-1 text-[#93a887]">
                    <Calendar className="w-3 h-3" />
                    {item.date}
                  </span>
                </div>
                <h4 className="text-base sm:text-lg font-bold text-[#f3f1ec] leading-snug">
                  {item.title}
                </h4>
                <p className="text-xs sm:text-sm text-[#aba79e] leading-relaxed">
                  {item.excerpt}
                </p>
                {item.url && (
                  <div className="pt-1">
                    {item.url.startsWith('/') ? (
                      <Link
                        href={item.url}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#d97d64] hover:bg-[#cb7159] text-[#151618] font-bold text-xs transition-colors"
                      >
                        <Newspaper className="w-3.5 h-3.5" />
                        <span>Leer nota editorial / entrevista</span>
                      </Link>
                    ) : (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#24252c] hover:bg-[#2e303b] text-[#e6cca0] font-semibold text-xs border border-[#31333d] transition-colors"
                      >
                        <span>Ver nota externa</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-[#8c887f] text-xs">No hay notas de prensa registradas para este artista aún.</p>
          )}
        </div>
      )}
    </div>
  );
};
