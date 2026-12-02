'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Artist } from '../../lib/types';
import { ArtistCard } from '../../components/ArtistCard';
import { Sparkles, Cpu, ArrowLeft, Search, Globe } from 'lucide-react';

interface MusicaIaClientProps {
  artists: Artist[];
}

export const MusicaIaClient: React.FC<MusicaIaClientProps> = ({ artists }) => {
  const [tab, setTab] = useState<'full_ai' | 'assisted' | 'all'>('full_ai');
  const [searchQuery, setSearchQuery] = useState('');

  const fullAiCount = useMemo(
    () => artists.filter((a) => a.aiLevel === 'full_ai').length,
    [artists]
  );
  const assistedCount = useMemo(
    () => artists.filter((a) => a.aiLevel === 'assisted').length,
    [artists]
  );

  const filtered = useMemo(() => {
    return artists.filter((a) => {
      const matchesTab =
        tab === 'all' ||
        (tab === 'full_ai' && a.aiLevel === 'full_ai') ||
        (tab === 'assisted' && a.aiLevel === 'assisted');

      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        a.stageName.toLowerCase().includes(q) ||
        (a.country || '').toLowerCase().includes(q) ||
        a.shortBio.toLowerCase().includes(q) ||
        a.genres.some((g) => g.toLowerCase().includes(q));

      return matchesTab && matchesQuery;
    });
  }, [artists, tab, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div>
        <Link
          href="/artistas"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8c887f] hover:text-[#e6cca0] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al Directorio Global de Artistas</span>
        </Link>
      </div>

      {/* Header + Reproductor Playlist 100% IA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#142530] via-[#1a1c26] to-[#1e1a2e] border border-[#06b6d4]/30 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#67e8f9]">
            <Cpu className="w-4 h-4" />
            <span>Sección Dedicada • Transparencia Creativa</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#f3f1ec]">
            Música IA &amp; Proyectos AI-Assisted
          </h1>
          <p className="text-xs sm:text-sm text-[#aba79e] max-w-2xl leading-relaxed">
            Un espacio separado y transparente para proyectos musicales generados{' '}
            <strong className="text-[#67e8f9]">100% con Inteligencia Artificial</strong> (aislados de la Home principal) y propuestas{' '}
            <strong className="text-[#c4b5fd]">AI-Assisted</strong> de creadores de todo el mundo.
          </p>
          <div className="pt-1">
            <a
              href="https://open.spotify.com/playlist/5HNrQyuCMkysSsDhyY5yza"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-[#0c120e] font-extrabold text-xs transition-colors"
            >
              <span>🎵 Abrir Playlist Música IA en Spotify</span>
            </a>
          </div>
        </div>

        {/* Slot acoplado con PersistentSpotifyPlayer para la Playlist Música IA */}
        <div className="lg:col-span-5 rounded-2xl bg-[#14151b] border border-[#06b6d4]/30 p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between px-1 pb-2 text-[11px]">
            <span className="font-bold text-[#67e8f9] uppercase tracking-wider">
              🤖 Playlist Música IA (100% IA &amp; AI-Assisted)
            </span>
            <span className="text-[#8c887f]">Spotify</span>
          </div>
          <div
            data-guta-spotify-slot="true"
            data-spotify-url="https://open.spotify.com/embed/playlist/5HNrQyuCMkysSsDhyY5yza?utm_source=generator&theme=0"
            data-spotify-title="Playlist Música IA — GUTA"
            className="w-full h-[352px] rounded-xl bg-[#0d0e10] border border-[#252834]"
          />
        </div>
      </div>

      {/* Controls */}
      <div className="natural-card p-4 sm:p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('full_ai')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'full_ai'
                ? 'bg-[#06b6d4] text-[#0c1419]'
                : 'bg-[#24252c] text-[#aba79e] hover:text-[#f3f1ec] border border-[#31333d]'
            }`}
          >
            🤖 100% IA ({fullAiCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('assisted')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'assisted'
                ? 'bg-[#7c3aed] text-[#f3f1ec]'
                : 'bg-[#24252c] text-[#aba79e] hover:text-[#f3f1ec] border border-[#31333d]'
            }`}
          >
            ✨ AI-Assisted ({assistedCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'all'
                ? 'bg-[#e6cca0] text-[#151618]'
                : 'bg-[#24252c] text-[#aba79e] hover:text-[#f3f1ec] border border-[#31333d]'
            }`}
          >
            Todos ({artists.length})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#8c887f] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar proyecto, país o género..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#18191e] border border-[#2e3039] text-[#f3f1ec] placeholder-[#78746c] text-xs focus:outline-none focus:border-[#06b6d4] transition-colors"
          />
        </div>
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filtered.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} />
          ))}
        </div>
      ) : (
        <div className="text-center py-14 natural-card rounded-2xl space-y-2.5">
          <Sparkles className="w-8 h-8 text-[#67e8f9]/70 mx-auto" />
          <h3 className="text-base font-bold text-[#f3f1ec]">
            Aún no hay proyectos en esta categoría
          </h3>
          <p className="text-xs text-[#8c887f] max-w-md mx-auto">
            Los artistas pueden declarar el uso de IA al registrarse o desde su Panel de Artista.
          </p>
          <div className="pt-2">
            <Link
              href="/registro"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#d97d64] hover:bg-[#c86d55] text-[#151618] font-bold text-xs transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Registrar proyecto</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
