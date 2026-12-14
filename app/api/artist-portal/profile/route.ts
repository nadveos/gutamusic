import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import PocketBase from 'pocketbase';
import { getServerAdminPb, POCKETBASE_URL } from '@/lib/pocketbase';
import {
  detectVideoPlatform,
  getVideoEmbedUrl,
  getVideoThumbnailUrl,
  isTikTokShortUrl,
  parseTikTokVideoId,
} from '@/lib/videoUtils';

export const dynamic = 'force-dynamic';

const DEFAULT_ARTIST_PHOTO =
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=800';

function generateSlug(name: string): string {
  const base = (name || '')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'artista';
}

function escapePbFilterValue(val: string): string {
  return (val || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function sanitizeUrlField(val: any, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {}
  return fallback;
}

function normalizeGenres(raw: any): string[] {
  const arr = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const cleaned = arr
    .map((g) => (typeof g === 'string' ? g.trim() : ''))
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : ['Pop'];
}

/**
 * Resuelve enlaces acortados de TikTok (tiktok.com/t/..., vm.tiktok.com/...) y
 * normaliza embedUrl / thumbnailUrl para YouTube (incl. playlists) y TikTok.
 */
async function normalizeArtistVideos(rawVideos: any): Promise<any[]> {
  if (!Array.isArray(rawVideos)) return [];
  const results = await Promise.all(
    rawVideos.map(async (vid: any) => {
      if (!vid || typeof vid !== 'object') return null;
      let rawUrl = typeof vid.url === 'string' ? vid.url.trim() : '';
      let embedUrl = typeof vid.embedUrl === 'string' ? vid.embedUrl.trim() : rawUrl;
      const platform = vid.platform || detectVideoPlatform(rawUrl || embedUrl);

      if (platform === 'tiktok' && (isTikTokShortUrl(rawUrl) || isTikTokShortUrl(embedUrl))) {
        const target = isTikTokShortUrl(rawUrl) ? rawUrl : embedUrl;
        try {
          const res = await fetch(target, {
            redirect: 'follow',
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
            },
            signal: AbortSignal.timeout(6000),
          });
          if (res.url && parseTikTokVideoId(res.url)) {
            rawUrl = res.url.split('?')[0];
          }
        } catch {}
      }

      const computedEmbed = getVideoEmbedUrl(rawUrl || embedUrl, platform);
      const computedThumb =
        (typeof vid.thumbnailUrl === 'string' &&
          vid.thumbnailUrl.trim() &&
          !vid.thumbnailUrl.includes('images.unsplash.com'))
          ? vid.thumbnailUrl.trim()
          : getVideoThumbnailUrl(rawUrl, platform) || '/brand/guta-musica-logo.png';

      return {
        ...vid,
        platform,
        url: rawUrl || embedUrl,
        embedUrl: computedEmbed || rawUrl || embedUrl,
        thumbnailUrl: computedThumb,
      };
    })
  );
  return results.filter(Boolean);
}

function formatPbError(err: any, fallbackMessage: string): string {
  const fieldData = err?.response?.data || err?.data?.data;
  if (fieldData && typeof fieldData === 'object' && Object.keys(fieldData).length > 0) {
    const details = Object.entries(fieldData)
      .map(([field, info]: [string, any]) => `${field}: ${info?.message || JSON.stringify(info)}`)
      .join(' | ');
    return `No se pudo guardar el perfil (${details})`;
  }
  return err?.message || fallbackMessage;
}

/**
 * Obtener usuario autenticado desde cookie
 */
async function getAuthenticatedUser(req: NextRequest) {
  const cookieHeader = req.headers.get('cookie') || '';
  if (!cookieHeader) return null;

  const userPb = new PocketBase(POCKETBASE_URL);
  userPb.authStore.loadFromCookie(cookieHeader);

  const record = userPb.authStore.record || userPb.authStore.model;
  if (!userPb.authStore.isValid || !record) {
    return null;
  }
  return record;
}

/**
 * GET /api/artist-portal/profile
 * Devuelve el perfil del artista asociado al usuario actual
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    }

    const adminPb = await getServerAdminPb();
    const safeId = escapePbFilterValue(user.id);
    const safeEmail = escapePbFilterValue((user.email || '').trim());

    let artistRecord: any = null;
    try {
      const filter = safeEmail
        ? `owner = "${safeId}" || contactEmail = "${safeEmail}"`
        : `owner = "${safeId}"`;
      artistRecord = await adminPb.collection('artists').getFirstListItem(filter, {
        requestKey: null,
      });
    } catch {
      // No existe todavía perfil de artista
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        stageName: (user as any).stageName || '',
      },
      artist: artistRecord,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Error al obtener perfil' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/artist-portal/profile
 * Crea la ficha inicial de la banda con status: 'pending' (o actualiza si ya existía para evitar duplicados)
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const {
      stageName,
      realName = '',
      genres = ['Pop'],
      city = '',
      province = '',
      country = 'Argentina',
      bio = '',
      shortBio = '',
      quotes = '',
      photoUrl = '',
      bannerUrl = '',
      socials = {},
      videos = [],
      discography = [],
      agenda = [],
      press = [],
      gallery = [],
      hasDiscrepancies = false,
      discrepanciesNotes = '',
      referralSource = '',
      aiLevel = '',
    } = body;

    const cleanStageName = (stageName || '').trim();
    if (!cleanStageName) {
      return NextResponse.json(
        { success: false, error: 'El nombre de la banda o solista es obligatorio.' },
        { status: 400 }
      );
    }

    const adminPb = await getServerAdminPb();
    const safeId = escapePbFilterValue(user.id);
    const cleanEmail = (user.email || '').trim().toLowerCase();
    const safeEmail = escapePbFilterValue(cleanEmail);

    const cleanGenres = normalizeGenres(genres);
    const cleanCountry = (country || '').trim() || 'Argentina';
    const cleanCity = (city || '').trim() || (province || '').trim() || cleanCountry;
    const cleanProvince = (province || '').trim() || cleanCity;
    const rawBio = (bio || '').trim();
    const rawShortBio = (shortBio || '').trim();
    const cleanBio =
      rawBio ||
      rawShortBio ||
      `${cleanStageName} — Proyecto musical de ${cleanGenres.join(', ')} (${cleanCountry}).`;
    const cleanShortBio =
      rawShortBio || cleanBio.replace(/<[^>]+>/g, '').trim().slice(0, 160);

    const cleanPhotoUrl = sanitizeUrlField(photoUrl, DEFAULT_ARTIST_PHOTO);
    const cleanBannerUrl = sanitizeUrlField(bannerUrl, sanitizeUrlField(photoUrl, ''));

    const cookieReferral = req.cookies.get('guta_referral_source')?.value || '';
    const finalReferral = (
      referralSource ||
      socials?.referralSource ||
      (user as any)?.referralSource ||
      cookieReferral ||
      ''
    ).trim();
    const cookieAiLevel = req.cookies.get('guta_ai_level')?.value || '';
    const rawAiLevel = aiLevel || socials?.aiLevel || cookieAiLevel || 'none';
    const finalAiLevel =
      rawAiLevel === 'assisted' || rawAiLevel === 'full_ai' ? rawAiLevel : 'none';
    const mergedSocials = {
      ...(socials && typeof socials === 'object' ? socials : {}),
      ...(finalReferral ? { referralSource: finalReferral } : {}),
      aiLevel: finalAiLevel,
    };

    // Comprobar si ya existe un perfil para este usuario o email (evitar duplicados)
    let existing: any = null;
    try {
      const filter = safeEmail
        ? `owner = "${safeId}" || contactEmail = "${safeEmail}"`
        : `owner = "${safeId}"`;
      existing = await adminPb.collection('artists').getFirstListItem(filter, {
        requestKey: null,
      });
    } catch {}

    if (existing) {
      const updatedExisting = await adminPb.collection('artists').update(
        existing.id,
        {
          owner: existing.owner || user.id,
          contactEmail: existing.contactEmail || cleanEmail,
          stageName: cleanStageName,
          realName: (realName || '').trim(),
          genres: cleanGenres,
          city: cleanCity,
          province: cleanProvince,
          country: cleanCountry,
          bio: cleanBio,
          shortBio: cleanShortBio,
          quotes: (quotes || '').trim(),
          photoUrl: cleanPhotoUrl,
          bannerUrl: cleanBannerUrl,
          socials: mergedSocials,
          videos: await normalizeArtistVideos(videos),
          discography: Array.isArray(discography) ? discography : [],
          agenda: Array.isArray(agenda) ? agenda : [],
          press: Array.isArray(press) ? press : [],
          gallery: Array.isArray(gallery)
            ? gallery.map((g: any) => sanitizeUrlField(g, '')).filter(Boolean)
            : [],
          hasDiscrepancies: Boolean(hasDiscrepancies),
        },
        { requestKey: null }
      );

      try {
        revalidatePath('/artistas');
        if (updatedExisting?.slug) revalidatePath(`/artistas/${updatedExisting.slug}`);
      } catch {}

      return NextResponse.json({
        success: true,
        message: '¡Perfil actualizado y sincronizado con éxito!',
        artist: updatedExisting,
      });
    }

    const slug = `${generateSlug(cleanStageName)}-${Math.random().toString(36).substring(2, 6)}`;

    const artistData: any = {
      owner: user.id,
      contactEmail: cleanEmail,
      slug,
      stageName: cleanStageName,
      realName: (realName || '').trim(),
      genres: cleanGenres,
      city: cleanCity,
      province: cleanProvince,
      country: cleanCountry,
      bio: cleanBio,
      shortBio: cleanShortBio,
      quotes: (quotes || '').trim(),
      photoUrl: cleanPhotoUrl,
      bannerUrl: cleanBannerUrl,
      featured: false,
      socials: mergedSocials,
      videos: await normalizeArtistVideos(videos),
      discography: Array.isArray(discography) ? discography : [],
      agenda: Array.isArray(agenda) ? agenda : [],
      press: Array.isArray(press) ? press : [],
      gallery: Array.isArray(gallery)
        ? gallery.map((g: any) => sanitizeUrlField(g, '')).filter(Boolean)
        : [],
      status: 'pending',
      hasDiscrepancies: Boolean(hasDiscrepancies),
      adminNotes: discrepanciesNotes || '',
      createdDate: new Date().toISOString().split('T')[0],
    };

    let createdRecord: any = null;
    try {
      createdRecord = await adminPb.collection('artists').create(artistData, {
        requestKey: null,
      });
    } catch (createErr: any) {
      console.error('Error al guardar en artists:', createErr?.response || createErr);
      return NextResponse.json(
        {
          success: false,
          error: formatPbError(createErr, 'Error al crear artista en la base de datos.'),
        },
        { status: 500 }
      );
    }

    // Registrar también en applications (si no existe ya una pendiente para este correo) y notificar a Telegram
    try {
      let existingApp: any = null;
      if (safeEmail) {
        try {
          existingApp = await adminPb
            .collection('applications')
            .getFirstListItem(`email = "${safeEmail}" && status = "pending"`, {
              requestKey: null,
            });
        } catch {}
      }

      if (!existingApp) {
        const appRecord = await adminPb.collection('applications').create(
          {
            stageName: cleanStageName,
            contactName: user.name || cleanStageName,
            email: cleanEmail,
            phone: '',
            genres: cleanGenres,
            city: cleanCity,
            province: cleanProvince,
            country: cleanCountry,
            bio: cleanBio,
            socials: mergedSocials,
            photoUrl: cleanPhotoUrl,
            message: finalReferral
              ? `Nos conoció por: ${finalReferral}`
              : 'Postulación creada desde el Portal de Artistas.',
            status: 'pending',
            submittedAt: new Date().toISOString(),
          },
          { requestKey: null }
        );

        const { notifyNewApplication } = await import('@/lib/services/telegramService');
        await notifyNewApplication({
          ...(appRecord as any),
          referralSource: finalReferral,
        });
      }
    } catch (appErr) {
      console.warn('Nota: application sync opcional:', appErr);
    }

    return NextResponse.json({
      success: true,
      message: '¡Perfil creado con éxito! Se encuentra en espera de aprobación.',
      artist: createdRecord,
    });
  } catch (error: any) {
    console.error('Error en POST /api/artist-portal/profile:', error);
    return NextResponse.json(
      { success: false, error: formatPbError(error, 'Error interno del servidor.') },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/artist-portal/profile
 * Edita la ficha existente del artista
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const {
      id,
      aiLevel,
      discrepanciesNotes,
      referralSource,
      ...fieldsToUpdate
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID de artista requerido.' }, { status: 400 });
    }

    const adminPb = await getServerAdminPb();
    const current = await adminPb.collection('artists').getOne(id, { requestKey: null });

    const userEmailLower = (user.email || '').trim().toLowerCase();
    const currentEmailLower = (current.contactEmail || '').trim().toLowerCase();
    const isOwner =
      !current.owner ||
      current.owner === user.id ||
      (userEmailLower && currentEmailLower === userEmailLower);

    if (!isOwner) {
      return NextResponse.json(
        { success: false, error: 'Permisos insuficientes para editar este artista.' },
        { status: 403 }
      );
    }

    const sanitizedUpdate: Record<string, any> = {
      ...fieldsToUpdate,
    };

    if (!current.owner) {
      sanitizedUpdate.owner = user.id;
    }

    if ('stageName' in sanitizedUpdate) {
      sanitizedUpdate.stageName = String(sanitizedUpdate.stageName || current.stageName || '').trim();
    }
    if ('genres' in sanitizedUpdate) {
      sanitizedUpdate.genres = normalizeGenres(sanitizedUpdate.genres);
    }
    if ('country' in sanitizedUpdate) {
      sanitizedUpdate.country = String(sanitizedUpdate.country || '').trim() || current.country || 'Argentina';
    }
    if ('city' in sanitizedUpdate) {
      sanitizedUpdate.city = String(sanitizedUpdate.city || '').trim();
    }
    if ('province' in sanitizedUpdate) {
      sanitizedUpdate.province =
        String(sanitizedUpdate.province || '').trim() || sanitizedUpdate.city || current.province || '';
    }
    if ('bio' in sanitizedUpdate) {
      sanitizedUpdate.bio = String(sanitizedUpdate.bio || '').trim();
      if (!sanitizedUpdate.shortBio && sanitizedUpdate.bio) {
        sanitizedUpdate.shortBio = sanitizedUpdate.bio.replace(/<[^>]+>/g, '').trim().slice(0, 160);
      }
    }
    if ('photoUrl' in sanitizedUpdate) {
      sanitizedUpdate.photoUrl = sanitizeUrlField(
        sanitizedUpdate.photoUrl,
        current.photoUrl || DEFAULT_ARTIST_PHOTO
      );
    }
    if ('bannerUrl' in sanitizedUpdate) {
      sanitizedUpdate.bannerUrl = sanitizeUrlField(sanitizedUpdate.bannerUrl, '');
    }
    if (Array.isArray(sanitizedUpdate.gallery)) {
      sanitizedUpdate.gallery = sanitizedUpdate.gallery
        .map((g: any) => sanitizeUrlField(g, ''))
        .filter(Boolean);
    }
    if ('videos' in sanitizedUpdate) {
      sanitizedUpdate.videos = await normalizeArtistVideos(sanitizedUpdate.videos);
    }

    const mergedSocials = {
      ...(current.socials || {}),
      ...(sanitizedUpdate.socials || {}),
      ...(referralSource ? { referralSource: String(referralSource).trim() } : {}),
      ...(aiLevel === 'none' || aiLevel === 'assisted' || aiLevel === 'full_ai' ? { aiLevel } : {}),
    };
    sanitizedUpdate.socials = mergedSocials;

    // Si estaba en needs_revision y el artista corrige y guarda, reenviar a pending para moderación
    if (current.status === 'needs_revision') {
      sanitizedUpdate.status = 'pending';
    } else if (discrepanciesNotes && current.status === 'pending') {
      sanitizedUpdate.adminNotes = discrepanciesNotes;
    }

    const updated = await adminPb.collection('artists').update(id, sanitizedUpdate, {
      requestKey: null,
    });

    try {
      revalidatePath('/artistas');
      if (updated?.slug) revalidatePath(`/artistas/${updated.slug}`);
    } catch {}

    return NextResponse.json({
      success: true,
      message: '¡Cambios guardados con éxito!',
      artist: updated,
    });
  } catch (error: any) {
    console.error('Error en PUT /api/artist-portal/profile:', error?.response || error);
    return NextResponse.json(
      { success: false, error: formatPbError(error, 'Error al actualizar artista.') },
      { status: 500 }
    );
  }
}
