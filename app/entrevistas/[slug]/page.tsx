import React, { cache } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { MusicDataService, isInterviewScheduledInFuture } from '../../../lib/api';
import { Radio, User, Calendar, ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { ShareButton } from '../../../components/ShareButton';
import { EditorialRenderer } from '../../../components/EditorialRenderer';

export const revalidate = 120;

const getCachedInterviewBySlug = cache(async (slug: string, includeScheduled = false) => {
  return MusicDataService.getInterviewBySlug(slug, { includeScheduled });
});

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ preview?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const isPreview = resolvedSearch?.preview === 'admin';
  const interview = await getCachedInterviewBySlug(slug, isPreview);

  if (!interview) {
    return { title: 'Entrevista No Encontrada | GUTA MÚSICA' };
  }

  const thumb = interview.thumbnailUrl || interview.artistPhoto || '';
  const isScheduled = isInterviewScheduledInFuture(interview.publishAt);

  return {
    title: `${interview.title} | GUTA MÚSICA`,
    description: interview.summary,
    ...(isScheduled ? { robots: { index: false, follow: false } } : {}),
    alternates: {
      canonical: `/entrevistas/${encodeURIComponent(interview.slug)}`,
    },
    openGraph: {
      title: interview.title,
      description: interview.summary,
      images: [thumb || '/brand/guta-musica-logo.png'],
    },
  };
}

function getEmbedVideoUrl(url: string): string {
  if (!url) return '';
  const ytMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=0`;
  }
  return url;
}

export default async function InterviewDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ preview?: string }>;
}) {
  const { slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const isPreview = resolvedSearch?.preview === 'admin';
  const interview = await getCachedInterviewBySlug(slug, isPreview);

  if (!interview) {
    notFound();
  }

  const isScheduled = isInterviewScheduledInFuture(interview.publishAt);
  const scheduledLabel =
    isScheduled && interview.publishAt
      ? new Intl.DateTimeFormat('es-AR', {
          timeZone: 'America/Argentina/Buenos_Aires',
          day: '2-digit',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(interview.publishAt))
      : '';

  // Fetch artist profile + full artist catalog in parallel (for auto-linking)
  const [artist, allArtists] = await Promise.all([
    interview.artistSlug
      ? MusicDataService.getArtistBySlug(interview.artistSlug)
      : Promise.resolve(null),
    MusicDataService.getArtists(),
  ]);

  // Build minimal ArtistRef list for the editorial auto-linker
  const artistRefs = allArtists.map((a) => ({ stageName: a.stageName, slug: a.slug }));

  const embedUrl = getEmbedVideoUrl(interview.videoUrl);
  const heroImage = interview.thumbnailUrl || interview.artistPhoto || artist?.photoUrl || '';

  return (
    <article className="max-w-4xl mx-auto space-y-8">
      {isScheduled && (
        <div className="p-4 rounded-xl bg-[#e6cca0]/15 border border-[#e6cca0]/45 text-[#e6cca0] text-xs flex items-center gap-2.5">
          <Clock className="w-4 h-4 shrink-0 text-[#d97d64]" />
          <span>
            <strong>Vista Previa Administrativa:</strong> Esta editorial está programada para salir al aire automáticamente el <strong>{scheduledLabel} hs (Argentina)</strong>. Todavía está oculta al público.
          </span>
        </div>
      )}

      {/* Top Nav & Share */}
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/entrevistas"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8c887f] hover:text-[#e6cca0] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver a todas las notas y entrevistas</span>
        </Link>

        <ShareButton
          title={`${interview.title} | GUTA MÚSICA`}
          text={interview.summary || interview.subtitle || `Entrevista exclusiva: ${interview.title}`}
          variant="compact"
        />
      </div>

      {/* Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-terracotta-soft">
            {interview.category}
          </span>
          <span className="text-xs text-[#aba79e] flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-[#93a887]" />
            {interview.date}
          </span>
          <span className="text-xs text-[#aba79e] flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-[#e6cca0]" />
            Conducción: <strong className="text-[#f3f1ec]">{interview.host}</strong>
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black text-[#f3f1ec] leading-tight">
          {interview.title}
        </h1>

        {interview.subtitle && (
          <p className="text-base text-[#c5c0b6] leading-relaxed border-l-2 border-[#d97d64] pl-3 italic">
            {interview.subtitle}
          </p>
        )}
      </div>

      {/* Video Player or Editorial Hero Banner */}
      {(embedUrl || heroImage) && (
        <div className="natural-card p-3 sm:p-4 rounded-2xl space-y-2.5">
          <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-[#2d2f38]">
            {embedUrl ? (
              <iframe
                src={embedUrl}
                title={interview.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            ) : heroImage ? (
              <Image
                src={heroImage}
                alt={interview.title}
                fill
                sizes="(max-width: 1200px) 100vw, 800px"
                className="object-cover"
                priority
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#78746c]">
                <Radio className="w-8 h-8 opacity-40" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Artist Link Bar */}
      {artist && (
        <div className="p-4 rounded-xl natural-panel flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="relative w-11 h-11 rounded-lg overflow-hidden border border-[#31333d]">
              <Image src={artist.photoUrl || '/brand/guta-musica-favicon-512.png'} alt={artist.stageName} fill sizes="44px" className="object-cover" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#f3f1ec]">{artist.stageName}</h4>
              <p className="text-xs text-[#8c887f]">
                {artist.city && artist.province && artist.city.toLowerCase() !== artist.province.toLowerCase()
                  ? `${artist.city}, ${artist.province}`
                  : (artist.province ? `${artist.province}, ${artist.country || 'Argentina'}` : (artist.country || 'Argentina'))}
              </p>
            </div>
          </div>

          <Link
            href={`/artistas/${artist.slug}`}
            className="px-3.5 py-1.5 rounded-lg bg-[#d97d64] hover:bg-[#cb7159] text-[#151618] font-bold text-xs transition-colors"
          >
            Ver Perfil Completo
          </Link>
        </div>
      )}

      {/* Key Highlights */}
      {interview.keyHighlights && interview.keyHighlights.length > 0 && (
        <div className="natural-card p-5 rounded-2xl space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e6cca0]">
            Puntos Clave de la Charla
          </h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#aba79e]">
            {interview.keyHighlights.map((hl, idx) => (
              <li key={idx} className="flex items-start gap-2 bg-[#24252c] p-2 rounded-lg border border-[#31333d]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#93a887] flex-shrink-0 mt-0.5" />
                <span>{hl}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Editorial Article Body */}
      <div className="natural-card p-6 sm:p-8 rounded-2xl space-y-2">
        <h2 className="text-xl font-bold text-[#f3f1ec] mb-4">Crónica & Reseña Periodística</h2>
        <EditorialRenderer text={interview.editorialText} artists={artistRefs} />
      </div>
    </article>
  );
}
