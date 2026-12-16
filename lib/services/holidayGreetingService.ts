import PocketBase from 'pocketbase';
import { getProfessionalsFromDb } from './professionalsService';
import { sendHolidayGreetingEmails } from './emailService';

// Fecha/hora objetivo: 24 de diciembre de 2026 a las 08:00 GMT-3 (hora Argentina)
export const HOLIDAY_DEFAULT_SCHEDULED_FOR = '2026-12-24T08:00:00-03:00';
export const HOLIDAY_DEFAULT_NEW_YEAR = 2027;
export const HOLIDAY_SETTINGS_KEY = 'holiday_greeting_campaign_2026';

export type HolidayRecipientCategory =
  | 'artista'
  | 'profesional'
  | 'entrevistado'
  | 'usuario'
  | 'postulacion';

export interface HolidayRecipient {
  email: string;
  name: string;
  categories: HolidayRecipientCategory[];
  sourceDetail?: string;
}

export interface HolidayRecipientBreakdown {
  totalUnique: number;
  artistsCount: number;
  professionalsCount: number;
  intervieweesCount: number;
  usersCount: number;
  applicationsCount: number;
  extractedInterviewEmails: Array<{
    email: string;
    interviewTitle: string;
    artistName: string;
  }>;
}

export interface HolidayCampaignState {
  status: 'draft' | 'scheduled_resend' | 'scheduled_cron' | 'sending' | 'sent';
  scheduledFor: string; // ISO con offset -03:00
  newYear: number;
  updatedAt: string;
  sentAt?: string;
  sentCount?: number;
  scheduledCount?: number;
  failedCount?: number;
  totalUnique?: number;
  lastError?: string;
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const IGNORED_EMAIL_DOMAINS = new Set([
  'guta.musica.ar',
  'example.com',
  'example.org',
  'test.com',
  'sentry.io',
]);

function isValidExternalEmail(raw: string): boolean {
  const email = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  const domain = email.split('@')[1] || '';
  if (IGNORED_EMAIL_DOMAINS.has(domain)) return false;
  if (/\.(png|jpg|jpeg|webp|svg|gif|mp3|mp4)$/i.test(email)) return false;
  return true;
}

function extractVisibleEmailsFromText(text?: unknown): string[] {
  if (!text) return [];
  const str = Array.isArray(text) ? text.join(' ') : String(text);
  const matches = str.match(EMAIL_REGEX) || [];
  const unique = new Set<string>();
  for (const m of matches) {
    const clean = m.trim().toLowerCase().replace(/[.,;:!?)]+$/, '');
    if (isValidExternalEmail(clean)) {
      unique.add(clean);
    }
  }
  return Array.from(unique);
}

/**
 * Recolecta y deduplica TODOS los correos válidos de:
 * - Artistas en catálogo (artists)
 * - Profesionales musicales (music_professionals)
 * - Personas entrevistadas (interviews: campos de email y emails visibles en el texto)
 * - Usuarios registrados (users) y postulaciones (applications)
 */
export async function collectHolidayRecipients(adminPb: PocketBase): Promise<{
  recipients: HolidayRecipient[];
  breakdown: HolidayRecipientBreakdown;
}> {
  const [artistsList, profsList, interviewsList, usersList, appsList] =
    await Promise.all([
      adminPb
        .collection('artists')
        .getFullList<any>({ requestKey: null })
        .catch(() => []),
      getProfessionalsFromDb({ onlyActive: false }).catch(() => []),
      adminPb
        .collection('interviews')
        .getFullList<any>({ requestKey: null })
        .catch(() => []),
      adminPb
        .collection('users')
        .getFullList<any>({ requestKey: null })
        .catch(() => []),
      adminPb
        .collection('applications')
        .getFullList<any>({ requestKey: null })
        .catch(() => []),
    ]);

  const map = new Map<string, HolidayRecipient>();
  const artistEmailById = new Map<string, string>();
  const artistEmailBySlug = new Map<string, string>();

  const addRecipient = (
    rawEmail: unknown,
    rawName: unknown,
    category: HolidayRecipientCategory,
    sourceDetail?: string
  ) => {
    if (!rawEmail || typeof rawEmail !== 'string') return;
    const email = rawEmail.trim().toLowerCase();
    if (!isValidExternalEmail(email)) return;

    const cleanName =
      (typeof rawName === 'string' && rawName.trim()) || '';

    const existing = map.get(email);
    if (existing) {
      if (!existing.categories.includes(category)) {
        existing.categories.push(category);
      }
      // Preferir un nombre más descriptivo (artista/profesional/entrevistado) sobre prefijo de email
      if (
        cleanName &&
        (existing.name === email.split('@')[0] ||
          category === 'artista' ||
          category === 'profesional')
      ) {
        existing.name = cleanName;
      }
      return;
    }

    map.set(email, {
      email,
      name: cleanName || email.split('@')[0],
      categories: [category],
      sourceDetail,
    });
  };

  // 1. Artistas
  for (const a of artistsList) {
    const email = (a.contactEmail || a.email || '').trim().toLowerCase();
    if (email && isValidExternalEmail(email)) {
      if (a.id) artistEmailById.set(String(a.id), email);
      if (a.slug) artistEmailBySlug.set(String(a.slug).toLowerCase(), email);
      addRecipient(email, a.stageName || a.realName, 'artista');
    }
  }

  // 2. Profesionales
  for (const p of profsList) {
    addRecipient(p.email, p.name, 'profesional');
  }

  // 3. Personas entrevistadas (emails directos + emails visibles en textos de las entrevistas + artista vinculado)
  const extractedInterviewEmails: Array<{
    email: string;
    interviewTitle: string;
    artistName: string;
  }> = [];
  const seenExtracted = new Set<string>();

  for (const iv of interviewsList) {
    const intervieweeName =
      (iv.artistName || iv.title || '').trim() || 'Entrevistado';
    const interviewTitle = (iv.title || intervieweeName).trim();

    // Emails directos en campos del registro
    const directCandidates = [iv.email, iv.contactEmail, iv.artistEmail];
    for (const candidate of directCandidates) {
      if (typeof candidate === 'string' && isValidExternalEmail(candidate)) {
        const clean = candidate.trim().toLowerCase();
        addRecipient(clean, intervieweeName, 'entrevistado', interviewTitle);
        if (!seenExtracted.has(clean)) {
          seenExtracted.add(clean);
          extractedInterviewEmails.push({
            email: clean,
            interviewTitle,
            artistName: intervieweeName,
          });
        }
      }
    }

    // Emails visibles dentro del contenido editorial/resumen/highlights
    const visibleEmails = [
      ...extractVisibleEmailsFromText(iv.editorialText),
      ...extractVisibleEmailsFromText(iv.summary),
      ...extractVisibleEmailsFromText(iv.subtitle),
      ...extractVisibleEmailsFromText(iv.keyHighlights),
    ];

    for (const foundEmail of visibleEmails) {
      addRecipient(foundEmail, intervieweeName, 'entrevistado', interviewTitle);
      if (!seenExtracted.has(foundEmail)) {
        seenExtracted.add(foundEmail);
        extractedInterviewEmails.push({
          email: foundEmail,
          interviewTitle,
          artistName: intervieweeName,
        });
      }
    }

    // Si la entrevista está vinculada a un artista con email, etiquetarlo también como entrevistado
    const linkedEmail =
      (iv.artistId && artistEmailById.get(String(iv.artistId))) ||
      (iv.artistSlug && artistEmailBySlug.get(String(iv.artistSlug).toLowerCase()));
    if (linkedEmail) {
      addRecipient(linkedEmail, intervieweeName, 'entrevistado', interviewTitle);
    }
  }

  // 4. Usuarios registrados (artistas/profesionales/sponsors)
  for (const u of usersList) {
    addRecipient(u.email, u.name, 'usuario');
  }

  // 5. Postulaciones
  for (const app of appsList) {
    addRecipient(app.email, app.stageName || app.contactName, 'postulacion');
  }

  const recipients = Array.from(map.values());

  const breakdown: HolidayRecipientBreakdown = {
    totalUnique: recipients.length,
    artistsCount: recipients.filter((r) => r.categories.includes('artista')).length,
    professionalsCount: recipients.filter((r) =>
      r.categories.includes('profesional')
    ).length,
    intervieweesCount: recipients.filter((r) =>
      r.categories.includes('entrevistado')
    ).length,
    usersCount: recipients.filter((r) => r.categories.includes('usuario')).length,
    applicationsCount: recipients.filter((r) =>
      r.categories.includes('postulacion')
    ).length,
    extractedInterviewEmails,
  };

  return { recipients, breakdown };
}

export async function getHolidayCampaignState(
  adminPb: PocketBase
): Promise<{ recordId: string | null; state: HolidayCampaignState }> {
  const defaultState: HolidayCampaignState = {
    status: 'draft',
    scheduledFor: HOLIDAY_DEFAULT_SCHEDULED_FOR,
    newYear: HOLIDAY_DEFAULT_NEW_YEAR,
    updatedAt: new Date().toISOString(),
  };

  try {
    const rec = await adminPb
      .collection('site_settings')
      .getFirstListItem(`key="${HOLIDAY_SETTINGS_KEY}"`, { requestKey: null });
    const parsed =
      typeof rec.data === 'string' ? JSON.parse(rec.data) : rec.data || {};
    return {
      recordId: rec.id,
      state: {
        ...defaultState,
        ...(parsed && typeof parsed === 'object' ? parsed : {}),
      },
    };
  } catch {
    return { recordId: null, state: defaultState };
  }
}

export async function saveHolidayCampaignState(
  adminPb: PocketBase,
  recordId: string | null,
  state: HolidayCampaignState
): Promise<void> {
  const payload = {
    key: HOLIDAY_SETTINGS_KEY,
    data: JSON.stringify({
      ...state,
      updatedAt: new Date().toISOString(),
    }),
  };

  try {
    if (recordId) {
      await adminPb
        .collection('site_settings')
        .update(recordId, payload, { requestKey: null });
    } else {
      await adminPb
        .collection('site_settings')
        .create(payload, { requestKey: null });
    }
  } catch (err) {
    console.warn('⚠️ No se pudo guardar estado de campaña festiva:', err);
  }
}

/**
 * Ejecuta el envío programado vía Cron si corresponde (fecha actual >= scheduledFor
 * y estado === 'scheduled_cron'). Es idempotente y seguro ante múltiples llamadas.
 */
export async function executeScheduledHolidayCronIfDue(
  adminPb: PocketBase
): Promise<{
  triggered: boolean;
  reason: string;
  sentCount?: number;
  failedCount?: number;
}> {
  const { recordId, state } = await getHolidayCampaignState(adminPb);

  if (state.status !== 'scheduled_cron') {
    return {
      triggered: false,
      reason: `Estado actual: ${state.status} (no pendiente de cron).`,
    };
  }

  const targetMs = Date.parse(state.scheduledFor || HOLIDAY_DEFAULT_SCHEDULED_FOR);
  if (isNaN(targetMs)) {
    return { triggered: false, reason: 'Fecha scheduledFor inválida.' };
  }

  if (Date.now() < targetMs) {
    return {
      triggered: false,
      reason: `Aún no llegó la hora programada (${state.scheduledFor}).`,
    };
  }

  // Bloqueo optimista para evitar doble envío concurrente
  await saveHolidayCampaignState(adminPb, recordId, {
    ...state,
    status: 'sending',
  });

  const { recipients } = await collectHolidayRecipients(adminPb);
  const sendRes = await sendHolidayGreetingEmails(recipients, {
    newYear: state.newYear || HOLIDAY_DEFAULT_NEW_YEAR,
  });

  const finalState: HolidayCampaignState = {
    ...state,
    status: sendRes.success ? 'sent' : 'scheduled_cron',
    sentAt: sendRes.success ? new Date().toISOString() : undefined,
    sentCount: sendRes.sentCount,
    failedCount: sendRes.failedCount,
    totalUnique: recipients.length,
    lastError: sendRes.error,
  };

  // Re-fetch recordId por si fue recién creado
  const latest = await getHolidayCampaignState(adminPb);
  await saveHolidayCampaignState(adminPb, latest.recordId || recordId, finalState);

  return {
    triggered: true,
    reason: sendRes.success
      ? `Saludo festivo enviado a ${sendRes.sentCount} destinatarios.`
      : sendRes.error || 'Error enviando saludo festivo.',
    sentCount: sendRes.sentCount,
    failedCount: sendRes.failedCount,
  };
}
