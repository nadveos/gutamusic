import { NextResponse } from 'next/server';
import { getServerAdminPb } from '../../../../lib/pocketbase';
import { executeScheduledHolidayCronIfDue } from '../../../../lib/services/holidayGreetingService';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/holiday-greeting
 * Verifica si la campaña festiva de Nochebuena, Navidad y Año Nuevo está programada
 * y si ya se alcanzó la fecha/hora objetivo (24-12 a las 08:00 GMT-3).
 * Si corresponde, dispara el envío de forma idempotente (una sola vez).
 */
export async function GET() {
  try {
    const adminPb = await getServerAdminPb();
    const result = await executeScheduledHolidayCronIfDue(adminPb);

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      ...result,
    });
  } catch (error: any) {
    console.error('❌ Error en cron holiday-greeting:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Error ejecutando cron de saludo festivo',
      },
      { status: 500 }
    );
  }
}
