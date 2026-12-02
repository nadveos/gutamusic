import React from 'react';
import type { Metadata } from 'next';
import { MusicDataService } from '../../lib/api';
import { MusicaIaClient } from './MusicaIaClient';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Música IA — Proyectos 100% IA & AI-Assisted | GUTA MÚSICA',
  description:
    'Espacio dedicado a proyectos musicales creados 100% con Inteligencia Artificial y propuestas AI-Assisted de artistas independientes de todo el mundo.',
  alternates: {
    canonical: '/musica-ia',
  },
};

export default async function MusicaIaPage() {
  const allArtists = await MusicDataService.getArtists();
  const aiArtists = allArtists.filter(
    (a) => a.aiLevel === 'full_ai' || a.aiLevel === 'assisted'
  );

  return <MusicaIaClient artists={aiArtists} />;
}
