import React from 'react';
import { Metadata } from 'next';
import { MusicDataService } from '../../lib/api';
import { ArtistsDirectoryClient } from './ArtistsDirectoryClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Directorio Global de Artistas & Bandas Emergentes | GUTA MÚSICA',
  description: 'Explorá el catálogo internacional de artistas independientes de todos los géneros y países del mundo.',
  alternates: {
    canonical: '/artistas',
  },
};

export default async function ArtistasPage() {
  const artists = await MusicDataService.getArtists();
  const genres = MusicDataService.getGenresList();

  // Orden prioritario para el directorio de artistas:
  // 1. Solo los marcados como Artista Destacado (featured && !featuredOfWeek)
  // 2. Artistas destacados de la semana (featuredOfWeek)
  // 3. Orden respectivo habitual (más recientes primero)
  const sortedArtists = [...artists].sort((a, b) => {
    const priorityA = a.featured && !a.featuredOfWeek ? 1 : a.featuredOfWeek ? 2 : 3;
    const priorityB = b.featured && !b.featuredOfWeek ? 1 : b.featuredOfWeek ? 2 : 3;
    return priorityA - priorityB;
  });

  return (
    <ArtistsDirectoryClient
      initialArtists={sortedArtists}
      genres={genres}
    />
  );
}
