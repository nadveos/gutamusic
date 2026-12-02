'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Artist, GenreType } from '../../lib/types';
import { ArtistCard } from '../../components/ArtistCard';
import { BrandAllianceShowcase } from '../../components/BrandAllianceShowcase';
import { Search, Mic2, MapPin, Globe, Sparkles } from 'lucide-react';

interface ArtistsDirectoryClientProps {
  initialArtists: Artist[];
  genres: GenreType[];
  initialGenre?: string;
}

export const ArtistsDirectoryClient: React.FC<ArtistsDirectoryClientProps> = ({
  initialArtists,
  genres,
  initialGenre,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string>(initialGenre || 'Todos');
  const [selectedCountry, setSelectedCountry] = useState<string>('Todos');
  const [selectedProvince, setSelectedProvince] = useState<string>('Todas');
  const [aiFilter, setAiFilter] = useState<'all' | 'organic' | 'assisted'>('all');

  // Leer ?genre= en cliente para permitir cacheo ISR en /artistas
  useEffect(() => {
    if (initialGenre) return;
    const genreParam = new URLSearchParams(window.location.search).get('genre');
    if (genreParam) {
      setSelectedGenre(genreParam);
    }
  }, [initialGenre]);

  const fullAiCount = useMemo(
    () => initialArtists.filter((a) => a.aiLevel === 'full_ai').length,
    [initialArtists]
  );

  const assistedCount = useMemo(
    () => initialArtists.filter((a) => a.aiLevel === 'assisted').length,
    [initialArtists]
  );

  // Excluir proyectos 100% IA del catálogo principal (tienen su propia sección /musica-ia)
  const sortedArtists = useMemo(() => {
    return initialArtists
      .filter((a) => a.aiLevel !== 'full_ai')
      .sort((a, b) => {
        const priorityA = a.featured && !a.featuredOfWeek ? 1 : a.featuredOfWeek ? 2 : 3;
        const priorityB = b.featured && !b.featuredOfWeek ? 1 : b.featuredOfWeek ? 2 : 3;
        return priorityA - priorityB;
      });
  }, [initialArtists]);

  const countries = useMemo(() => {
    const list = Array.from(
      new Set(sortedArtists.map((a) => (a.country || 'Argentina').trim()))
    )
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    return ['Todos', ...list];
  }, [sortedArtists]);

  const provinces = useMemo(() => {
    const base =
      selectedCountry === 'Todos'
        ? sortedArtists
        : sortedArtists.filter(
            (a) => (a.country || 'Argentina').trim().toLowerCase() === selectedCountry.toLowerCase()
          );
    const list = Array.from(new Set(base.map((a) => a.province))).filter(Boolean);
    return ['Todas', ...list];
  }, [sortedArtists, selectedCountry]);

  const filteredArtists = useMemo(() => {
    return sortedArtists.filter((artist) => {
      const matchesAi =
        aiFilter === 'all' ||
        (aiFilter === 'organic' && artist.aiLevel !== 'assisted') ||
        (aiFilter === 'assisted' && artist.aiLevel === 'assisted');

      const matchesGenre =
        selectedGenre === 'Todos' ||
        artist.genres.some((g) => g.toLowerCase() === selectedGenre.toLowerCase());

      const matchesCountry =
        selectedCountry === 'Todos' ||
        (artist.country || 'Argentina').trim().toLowerCase() === selectedCountry.toLowerCase();

      const matchesProvince =
        selectedProvince === 'Todas' || artist.province === selectedProvince;

      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        artist.stageName.toLowerCase().includes(q) ||
        artist.city.toLowerCase().includes(q) ||
        artist.province.toLowerCase().includes(q) ||
        (artist.country || '').toLowerCase().includes(q) ||
        artist.shortBio.toLowerCase().includes(q) ||
        artist.genres.some((g) => g.toLowerCase().includes(q));

      return matchesAi && matchesGenre && matchesCountry && matchesProvince && matchesQuery;
    });
  }, [sortedArtists, aiFilter, selectedGenre, selectedCountry, selectedProvince, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e6cca0]">
            <Globe className="w-3.5 h-3.5" />
            <span>Directorio Global de Música</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#f3f1ec]">
            Artistas & Bandas Emergentes
          </h1>
          <p className="text-[#aba79e] text-xs sm:text-sm max-w-2xl">
            Explorá solistas, agrupaciones y proyectos independientes de todos los géneros y rincones del mundo.
          </p>
        </div>

        <Link
          href="/musica-ia"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#142530]/80 hover:bg-[#19303f] border border-[#06b6d4]/40 text-[#67e8f9] text-xs font-bold transition-colors shrink-0 self-start md:self-auto"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Explorar Sección Música 100% IA{fullAiCount > 0 ? ` (${fullAiCount})` : ''} →</span>
        </Link>
      </div>

      {/* Filter and Search Controls */}
      <div className="natural-card p-4 sm:p-5 rounded-2xl space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-[#8c887f] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nombre, país, ciudad o género..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#18191e] border border-[#2e3039] text-[#f3f1ec] placeholder-[#78746c] text-xs focus:outline-none focus:border-[#d97d64] transition-colors"
            />
          </div>

          {/* Country Filter */}
          <div className="sm:col-span-3 flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-[#e6cca0] flex-shrink-0" />
            <select
              value={selectedCountry}
              onChange={(e) => {
                setSelectedCountry(e.target.value);
                setSelectedProvince('Todas');
              }}
              className="w-full px-3 py-2 rounded-xl bg-[#18191e] border border-[#2e3039] text-[#f3f1ec] text-xs focus:outline-none focus:border-[#d97d64]"
            >
              <option value="Todos">Todos los Países</option>
              {countries.filter((c) => c !== 'Todos').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Province / Region Filter */}
          <div className="sm:col-span-4 flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-[#d97d64] flex-shrink-0" />
            <select
              value={selectedProvince}
              onChange={(e) => setSelectedProvince(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#18191e] border border-[#2e3039] text-[#f3f1ec] text-xs focus:outline-none focus:border-[#d97d64]"
            >
              <option value="Todas">Todas las Provincias / Regiones</option>
              {provinces.filter((p) => p !== 'Todas').map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* AI Filter Tabs */}
        <div className="pt-2 border-t border-[#2a2c35] flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#8c887f]">Producción:</span>
          {[
            { id: 'all' as const, label: 'Todos' },
            { id: 'organic' as const, label: '🎵 Orgánicos / Tradicionales' },
            { id: 'assisted' as const, label: `✨ AI-Assisted${assistedCount > 0 ? ` (${assistedCount})` : ''}` },
          ].map((tab) => {
            const active = aiFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAiFilter(tab.id)}
                className={`text-xs px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                  active
                    ? tab.id === 'assisted'
                      ? 'bg-[#7c3aed] text-[#f3f1ec]'
                      : 'bg-[#e6cca0] text-[#151618]'
                    : 'bg-[#24252c] text-[#aba79e] hover:bg-[#2c2e37] hover:text-[#f3f1ec] border border-[#31333d]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          {fullAiCount > 0 && (
            <Link
              href="/musica-ia"
              className="text-xs px-3 py-1 rounded-lg font-semibold bg-[#142530] hover:bg-[#19303f] text-[#67e8f9] border border-[#06b6d4]/45 transition-colors"
            >
              🤖 Ver 100% IA ({fullAiCount}) →
            </Link>
          )}
        </div>

        {/* Genre Badges Pills */}
        <div className="pt-2 border-t border-[#2a2c35] flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#8c887f] mr-1">Géneros:</span>
          {['Todos', ...genres].map((genre) => {
            const isSelected = selectedGenre === genre;
            return (
              <button
                key={genre}
                onClick={() => setSelectedGenre(genre)}
                className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  isSelected
                    ? 'bg-[#d97d64] text-[#151618] font-bold'
                    : 'bg-[#24252c] text-[#aba79e] hover:bg-[#2c2e37] hover:text-[#f3f1ec] border border-[#31333d]'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-[#8c887f] px-1">
        <span>
          Mostrando <strong className="text-[#f3f1ec]">{filteredArtists.length}</strong> de {sortedArtists.length} artistas
        </span>
        {(searchQuery || selectedGenre !== 'Todos' || selectedCountry !== 'Todos' || selectedProvince !== 'Todas' || aiFilter !== 'all') && (
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedGenre('Todos');
              setSelectedCountry('Todos');
              setSelectedProvince('Todas');
              setAiFilter('all');
            }}
            className="text-[#e6cca0] hover:underline"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Artists Grid */}
      {filteredArtists.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredArtists.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 natural-card rounded-2xl space-y-2">
          <Mic2 className="w-8 h-8 text-[#78746c] mx-auto" />
          <h3 className="text-base font-bold text-[#f3f1ec]">No se encontraron artistas</h3>
          <p className="text-xs text-[#8c887f] max-w-xs mx-auto">
            Probá ajustando los términos de búsqueda o seleccionando otro género.
          </p>
        </div>
      )}

      {/* Auspicios específicos del catálogo de artistas (artistas_catalog & all_sections) */}
      <BrandAllianceShowcase
        sector="artistas_catalog"
        title="Servicios, Equipamiento & Aliados para Músicos"
        subtitle="Luthiers, estudios de grabación, salas de ensayo y marcas oficiales asociadas"
        compact
      />
    </div>
  );
};
