import { getServerAdminPb } from '../pocketbase';

export interface WeeklyFeaturedStatus {
  isExpired: boolean;
  daysElapsed: number; // 1 a 7
  daysRemaining: number; // 0 a 7
  startDateStr: string;
  expiryDateStr: string;
}

/**
 * Devuelve la fecha actual (o de un Date dado) en formato YYYY-MM-DD en huso horario de Argentina
 */
export function getArgentinaDateIso(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  return date.toISOString().split('T')[0];
}

function parseIsoDayUtcMs(isoDateStr: string): number | null {
  const m = isoDateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) {
    const parsed = new Date(isoDateStr);
    if (isNaN(parsed.getTime())) return null;
    const argIso = getArgentinaDateIso(parsed);
    return parseIsoDayUtcMs(argIso);
  }
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatUtcDayMs(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Calcula el estado de vigencia de un artista semanal (7 días corridos en calendario argentino,
 * incluyendo el día de inicio: día 0 = quedan 7d ... día 6 = queda 1d, día >= 7 = expirado).
 */
export function getWeeklyFeaturedStatus(featuredOfWeekDate?: string): WeeklyFeaturedStatus {
  const todayIso = getArgentinaDateIso();
  const todayMs = parseIsoDayUtcMs(todayIso) ?? Date.now();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  if (!featuredOfWeekDate || !featuredOfWeekDate.trim()) {
    return {
      isExpired: false,
      daysElapsed: 1,
      daysRemaining: 7,
      startDateStr: todayIso,
      expiryDateStr: formatUtcDayMs(todayMs + 7 * ONE_DAY_MS),
    };
  }

  const startMs = parseIsoDayUtcMs(featuredOfWeekDate);
  if (startMs === null) {
    return {
      isExpired: false,
      daysElapsed: 1,
      daysRemaining: 7,
      startDateStr: todayIso,
      expiryDateStr: formatUtcDayMs(todayMs + 7 * ONE_DAY_MS),
    };
  }

  const diffDays = Math.max(0, Math.floor((todayMs - startMs) / ONE_DAY_MS));
  const isExpired = diffDays >= 7;
  const daysElapsed = Math.min(7, diffDays + 1);
  const daysRemaining = isExpired ? 0 : Math.max(1, 7 - diffDays);

  return {
    isExpired,
    daysElapsed,
    daysRemaining,
    startDateStr: formatUtcDayMs(startMs),
    expiryDateStr: formatUtcDayMs(startMs + 7 * ONE_DAY_MS),
  };
}

/**
 * Revisa todos los artistas con featuredOfWeek = true en PocketBase.
 * Desmarca automáticamente a aquellos cuyo período de 7 días haya expirado
 * e inicializa la fecha de hoy si algún registro activo no tenía fecha asignada.
 * ⚠️ Los destacados principales (featured = true / consagrados) JAMÁS se tocan.
 */
export async function checkAndRotateWeeklyFeatured() {
  const pb = await getServerAdminPb();

  try {
    const weeklyArtists = await pb.collection('artists').getFullList<any>({
      filter: 'featuredOfWeek = true',
      requestKey: null,
    });

    if (!weeklyArtists || weeklyArtists.length === 0) {
      return { rotatedCount: 0, expiredArtists: [], activeArtists: [] };
    }

    const expiredArtists: { id: string; stageName: string; startDate: string }[] = [];
    const activeArtists: { id: string; stageName: string; daysRemaining: number }[] = [];
    const todayIso = getArgentinaDateIso();

    for (const artist of weeklyArtists) {
      if (!artist.featuredOfWeekDate) {
        try {
          await pb.collection('artists').update(
            artist.id,
            { featuredOfWeekDate: todayIso },
            { requestKey: null }
          );
        } catch {}
        activeArtists.push({
          id: artist.id,
          stageName: artist.stageName,
          daysRemaining: 7,
        });
        continue;
      }

      const status = getWeeklyFeaturedStatus(artist.featuredOfWeekDate);

      if (status.isExpired) {
        try {
          await pb.collection('artists').update(
            artist.id,
            {
              featuredOfWeek: false,
              featuredOfWeekDate: '',
            },
            { requestKey: null }
          );
          expiredArtists.push({
            id: artist.id,
            stageName: artist.stageName,
            startDate: artist.featuredOfWeekDate,
          });
        } catch (updateErr) {
          console.error(`❌ Error al desmarcar artista semanal expirado (${artist.stageName}):`, updateErr);
        }
      } else {
        activeArtists.push({
          id: artist.id,
          stageName: artist.stageName,
          daysRemaining: status.daysRemaining,
        });
      }
    }

    return {
      rotatedCount: expiredArtists.length,
      expiredArtists,
      activeArtists,
    };
  } catch (err: any) {
    console.error('❌ Error en checkAndRotateWeeklyFeatured:', err);
    return { rotatedCount: 0, expiredArtists: [], activeArtists: [], error: err.message };
  }
}
