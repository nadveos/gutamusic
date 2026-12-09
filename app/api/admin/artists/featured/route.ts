import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getServerAdminPb } from '@/lib/pocketbase';
import { getArgentinaDateIso } from '@/lib/services/featuredRotationService';

export const dynamic = 'force-dynamic';

function revalidateArtistPaths(slug?: string) {
  revalidatePath('/', 'layout');
  revalidatePath('/');
  revalidatePath('/artistas');
  revalidatePath('/musica-ia');
  revalidatePath('/admin/artistas');
  if (slug) {
    revalidatePath(`/artistas/${slug}`);
  }
}

/**
 * PATCH /api/admin/artists/featured
 * Actualiza de forma atómica y autenticada en servidor el estado de Consagrado (featured)
 * y/o Destacado de la Semana (featuredOfWeek + featuredOfWeekDate) e invalida la caché de Home al instante.
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, featured, featuredOfWeek, renewWeekly } = body || {};

    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { success: false, error: 'ID de artista requerido.' },
        { status: 400 }
      );
    }

    const pb = await getServerAdminPb();
    const current = await pb.collection('artists').getOne<any>(id, { requestKey: null });

    const updatePayload: Record<string, any> = {};
    const todayIso = getArgentinaDateIso();

    if (typeof featured === 'boolean') {
      updatePayload.featured = featured;
    }

    if (renewWeekly === true) {
      updatePayload.featuredOfWeek = true;
      updatePayload.featuredOfWeekDate = todayIso;
    } else if (typeof featuredOfWeek === 'boolean') {
      updatePayload.featuredOfWeek = featuredOfWeek;
      updatePayload.featuredOfWeekDate = featuredOfWeek
        ? current?.featuredOfWeek && current?.featuredOfWeekDate
          ? current.featuredOfWeekDate
          : todayIso
        : '';
    }

    if (Object.keys(updatePayload).length === 0) {
      return NextResponse.json(
        { success: false, error: 'No se especificaron cambios de destacado.' },
        { status: 400 }
      );
    }

    const updated = await pb.collection('artists').update(id, updatePayload, {
      requestKey: null,
    });

    revalidateArtistPaths(updated?.slug || current?.slug);

    return NextResponse.json({
      success: true,
      artist: {
        id: updated.id,
        slug: updated.slug,
        stageName: updated.stageName,
        featured: Boolean(updated.featured),
        featuredOfWeek: Boolean(updated.featuredOfWeek),
        featuredOfWeekDate: updated.featuredOfWeekDate || '',
      },
    });
  } catch (err: any) {
    console.error('Error en PATCH /api/admin/artists/featured:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'No se pudo actualizar el estado de destacado.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/artists/featured
 * Revalida al instante la caché de la Home y del catálogo tras crear o editar un artista en /admin.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    revalidateArtistPaths(body?.slug);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Error al revalidar rutas.' },
      { status: 500 }
    );
  }
}
