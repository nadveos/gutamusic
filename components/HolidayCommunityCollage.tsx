'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Music2,
  Headphones,
  Mic2,
  Pause,
  Play,
  ArrowRight,
  Heart,
} from 'lucide-react';

export interface CollageMember {
  id: string;
  name: string;
  role: 'artista' | 'profesional' | 'entrevistado';
  subtitle?: string;
  photoUrl: string;
  href: string;
}

interface HolidayCommunityCollageProps {
  members: CollageMember[];
  counts: {
    artists: number;
    professionals: number;
    interviews: number;
  };
}

const ROLE_META: Record<
  CollageMember['role'],
  { label: string; badgeClass: string; borderHover: string }
> = {
  artista: {
    label: 'Artista',
    badgeClass: 'bg-[#d97d64]/90 text-[#121316]',
    borderHover: 'hover:border-[#d97d64]',
  },
  profesional: {
    label: 'Profesional',
    badgeClass: 'bg-[#5ce487]/90 text-[#0f1712]',
    borderHover: 'hover:border-[#5ce487]',
  },
  entrevistado: {
    label: 'Entrevistado',
    badgeClass: 'bg-[#e6cca0]/95 text-[#121316]',
    borderHover: 'hover:border-[#e6cca0]',
  },
};

function ensureMinItems(items: CollageMember[], minCount: number): CollageMember[] {
  if (items.length === 0) return [];
  const result: CollageMember[] = [];
  while (result.length < minCount) {
    result.push(...items);
  }
  return result;
}

export const HolidayCommunityCollage: React.FC<HolidayCommunityCollageProps> = ({
  members,
  counts,
}) => {
  const [activeFilter, setActiveFilter] = useState<
    'all' | 'artista' | 'profesional' | 'entrevistado'
  >('all');
  const [isPaused, setIsPaused] = useState(false);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  const filteredMembers = useMemo(() => {
    const valid = members.filter((m) => !brokenIds[m.id] && Boolean(m.photoUrl));
    if (activeFilter === 'all') return valid;
    return valid.filter((m) => m.role === activeFilter);
  }, [members, activeFilter, brokenIds]);

  const { rowOne, rowTwo } = useMemo(() => {
    if (filteredMembers.length === 0) {
      return { rowOne: [], rowTwo: [] };
    }

    const r1: CollageMember[] = [];
    const r2: CollageMember[] = [];
    filteredMembers.forEach((item, idx) => {
      if (idx % 2 === 0) r1.push(item);
      else r2.push(item);
    });

    const safeR1 = ensureMinItems(r1.length > 0 ? r1 : filteredMembers, 10);
    const safeR2 = ensureMinItems(r2.length > 0 ? r2 : [...filteredMembers].reverse(), 10);

    return { rowOne: safeR1, rowTwo: safeR2 };
  }, [filteredMembers]);

  if (members.length === 0) return null;

  const renderTile = (member: CollageMember, idx: number, rowKey: string) => {
    const meta = ROLE_META[member.role];
    // Ritmo visual de collage: alternar tamaños y desplazamientos verticales sutiles
    const isTall = idx % 3 === 0;
    const isOffset = idx % 2 === 1;
    const widthClass = isTall
      ? 'w-[144px] sm:w-[172px] h-[168px] sm:h-[196px]'
      : 'w-[132px] sm:w-[156px] h-[152px] sm:h-[178px]';

    return (
      <Link
        key={`${rowKey}-${member.id}-${idx}`}
        href={member.href}
        className={`group/tile relative shrink-0 rounded-2xl overflow-hidden border border-[#2f3240] ${meta.borderHover} bg-[#14151a] shadow-lg transition-all duration-300 hover:-translate-y-1.5 hover:scale-[1.03] hover:z-20 ${widthClass} ${
          isOffset ? 'mt-2.5' : 'mb-2.5'
        }`}
      >
        <img
          src={member.photoUrl}
          alt={member.name}
          loading="lazy"
          decoding="async"
          onError={() =>
            setBrokenIds((prev) => ({
              ...prev,
              [member.id]: true,
            }))
          }
          className="w-full h-full object-cover object-center transition-transform duration-700 group-hover/tile:scale-110"
        />

        {/* Gradiente inferior para legibilidad */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f1014] via-[#0f1014]/35 to-transparent opacity-90 group-hover/tile:opacity-80 transition-opacity" />

        {/* Badge de categoría */}
        <span
          className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shadow-sm ${meta.badgeClass}`}
        >
          {meta.label}
        </span>

        {/* Nombre y detalle */}
        <div className="absolute inset-x-0 bottom-0 p-2.5 space-y-0.5">
          <p className="text-xs font-extrabold text-[#f3f1ec] leading-tight line-clamp-1 group-hover/tile:text-[#e6cca0] transition-colors">
            {member.name}
          </p>
          {member.subtitle && (
            <p className="text-[10px] text-[#c5c0b6] leading-tight line-clamp-1 opacity-85">
              {member.subtitle}
            </p>
          )}
        </div>
      </Link>
    );
  };

  return (
    <section
      aria-label="Homenaje de Fin de Año — Comunidad GUTA MÚSICA"
      className="relative w-full rounded-3xl overflow-hidden border border-[#e6cca0]/35 bg-gradient-to-br from-[#1f1918] via-[#171820] to-[#151c18] shadow-2xl shadow-black/40"
    >
      {/* Luces ambientales cálidas de Fiestas */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#e6cca0]/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 w-80 h-80 rounded-full bg-[#d97d64]/12 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-40 rounded-full bg-[#93a887]/8 blur-3xl" />

      {/* Destellos sutiles */}
      <span
        className="pointer-events-none absolute top-6 right-16 w-1.5 h-1.5 rounded-full bg-[#e6cca0] animate-guta-twinkle"
        style={{ animationDelay: '0s' }}
      />
      <span
        className="pointer-events-none absolute top-14 right-36 w-1 h-1 rounded-full bg-[#d97d64] animate-guta-twinkle"
        style={{ animationDelay: '1.1s' }}
      />
      <span
        className="pointer-events-none absolute bottom-10 left-12 w-1.5 h-1.5 rounded-full bg-[#e6cca0] animate-guta-twinkle"
        style={{ animationDelay: '2.1s' }}
      />

      {/* Cabecera del Destacado */}
      <div className="relative z-10 px-5 pt-6 pb-4 sm:px-8 sm:pt-7 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-[#e6cca0]/15 text-[#e6cca0] border border-[#e6cca0]/40">
              <Sparkles className="w-3 h-3 text-[#d97d64]" />
              <span>Nochebuena • Navidad • Año Nuevo 2027</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#22242e]/90 text-[#c5c0b6] border border-[#323544]">
              <Heart className="w-3 h-3 text-[#d97d64] fill-current" />
              <span>Comunidad GUTA MÚSICA</span>
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-black text-[#f3f1ec] tracking-tight leading-tight">
            Gracias a los{' '}
            <span className="text-[#d97d64]">artistas</span>,{' '}
            <span className="text-[#5ce487]">profesionales</span> y{' '}
            <span className="text-[#e6cca0]">entrevistados</span> que hicieron vibrar este año
          </h2>

          <p className="text-xs sm:text-sm text-[#bab5ab] leading-relaxed">
            Celebramos cada canción, cada estudio y cada historia compartida en nuestra plataforma.
            ¡Les deseamos una Nochebuena llena de música, una feliz Navidad y un 2027 colmado de escenarios!
          </p>
        </div>

        {/* Filtros de categoría + control pausa */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {[
            { id: 'all', label: `Todos (${members.length})`, icon: Sparkles },
            { id: 'artista', label: `Artistas (${counts.artists})`, icon: Music2 },
            { id: 'profesional', label: `Profesionales (${counts.professionals})`, icon: Headphones },
            { id: 'entrevistado', label: `Entrevistados (${counts.interviews})`, icon: Mic2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id as any)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#e6cca0] text-[#141518] border-[#e6cca0] shadow-md shadow-[#e6cca0]/20'
                    : 'bg-[#1c1e26]/90 text-[#aba79e] border-[#2f3240] hover:text-[#f3f1ec] hover:border-[#44485c]'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{tab.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Reanudar animación del collage' : 'Pausar animación del collage'}
            title={isPaused ? 'Reanudar animación' : 'Pausar animación'}
            className="p-1.5 rounded-xl bg-[#1c1e26]/90 hover:bg-[#272a36] text-[#e6cca0] border border-[#2f3240] transition-colors cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collage Animado en 2 Filas (Marquee infinito bidireccional con pausa en hover) */}
      <div className="relative z-10 py-3 space-y-3 guta-marquee-container">
        {/* Máscaras laterales de fundido suave */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 z-20 bg-gradient-to-r from-[#1a181a] via-[#1a181a]/70 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 z-20 bg-gradient-to-l from-[#151b18] via-[#151b18]/70 to-transparent" />

        {/* Fila 1: desliza hacia la izquierda */}
        {rowOne.length > 0 && (
          <div className="overflow-hidden">
            <div
              className={`flex items-center gap-3 w-max animate-guta-marquee-left ${
                isPaused ? 'guta-collage-paused' : ''
              }`}
            >
              {rowOne.map((m, i) => renderTile(m, i, 'r1a'))}
              {rowOne.map((m, i) => renderTile(m, i, 'r1b'))}
            </div>
          </div>
        )}

        {/* Fila 2: desliza hacia la derecha */}
        {rowTwo.length > 0 && (
          <div className="overflow-hidden">
            <div
              className={`flex items-center gap-3 w-max animate-guta-marquee-right ${
                isPaused ? 'guta-collage-paused' : ''
              }`}
            >
              {rowTwo.map((m, i) => renderTile(m, i, 'r2a'))}
              {rowTwo.map((m, i) => renderTile(m, i, 'r2b'))}
            </div>
          </div>
        )}
      </div>

      {/* Pie del destacado con accesos rápidos */}
      <div className="relative z-10 px-5 pb-5 pt-2 sm:px-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#2a2c38]/80 bg-[#131419]/45">
        <p className="text-[11px] sm:text-xs text-[#aba79e]">
          Tocá cualquier foto para descubrir su perfil, música o entrevista completa. ✨
        </p>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
          <Link
            href="/artistas"
            className="inline-flex items-center gap-1 text-[#d97d64] hover:text-[#f3f1ec] transition-colors"
          >
            <span>Explorar Artistas</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
          <span className="text-[#393c4a]">•</span>
          <Link
            href="/profesionales"
            className="inline-flex items-center gap-1 text-[#5ce487] hover:text-[#f3f1ec] transition-colors"
          >
            <span>Profesionales</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
          <span className="text-[#393c4a]">•</span>
          <Link
            href="/entrevistas"
            className="inline-flex items-center gap-1 text-[#e6cca0] hover:text-[#f3f1ec] transition-colors"
          >
            <span>Entrevistas</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </section>
  );
};
