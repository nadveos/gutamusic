import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getServerAdminPb } from '@/lib/pocketbase';
import { ArtistAiLevel } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_LEVELS: ArtistAiLevel[] = ['none', 'assisted', 'full_ai'];

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const aiLevel = body?.aiLevel as ArtistAiLevel;
    const ids: string[] = Array.isArray(body?.ids)
      ? body.ids.filter((id: any) => typeof id === 'string' && id.trim().length > 0)
      : typeof body?.id === 'string' && body.id.trim().length > 0
      ? [body.id.trim()]
      : [];

    if (!VALID_LEVELS.includes(aiLevel)) {
      return NextResponse.json(
        { success: false, error: 'Nivel de IA inválido (use none, assisted o full_ai).' },
        { status: 400 }
      );
    }

    if (ids.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Se requiere al menos un ID de artista.' },
        { status: 400 }
      );
    }

    const pb = await getServerAdminPb();
    let updatedCount = 0;

    for (const id of ids) {
      try {
        const current = await pb.collection('artists').getOne<any>(id, { requestKey: null });
        const mergedSocials = {
          ...(current?.socials || {}),
          aiLevel,
        };
        await pb.collection('artists').update(
          id,
          { socials: mergedSocials },
          { requestKey: null }
        );
        updatedCount++;
        if (current?.slug) {
          revalidatePath(`/artistas/${current.slug}`);
        }
      } catch (err: any) {
        console.error(`Error actualizando aiLevel para artista ${id}:`, err?.message);
      }
    }

    revalidatePath('/');
    revalidatePath('/artistas');
    revalidatePath('/musica-ia');
    revalidatePath('/admin/artistas');

    return NextResponse.json({
      success: updatedCount > 0,
      updatedCount,
      aiLevel,
    });
  } catch (err: any) {
    console.error('Error en PATCH /api/admin/artists/ai-level:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Error al actualizar nivel de IA.' },
      { status: 500 }
    );
  }
}
