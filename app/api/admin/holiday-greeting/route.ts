import { NextRequest, NextResponse } from 'next/server';
import PocketBase from 'pocketbase';
import { POCKETBASE_URL, getServerAdminPb } from '../../../../lib/pocketbase';
import { sendHolidayGreetingEmails } from '../../../../lib/services/emailService';
import {
  collectHolidayRecipients,
  getHolidayCampaignState,
  saveHolidayCampaignState,
  HOLIDAY_DEFAULT_SCHEDULED_FOR,
  HOLIDAY_DEFAULT_NEW_YEAR,
  HolidayCampaignState,
} from '../../../../lib/services/holidayGreetingService';

export const dynamic = 'force-dynamic';

async function getAuthenticatedAdminPb(): Promise<PocketBase | null> {
  try {
    const { cookies } = await import('next/headers');
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();
    if (cookieHeader) {
      const clientPb = new PocketBase(POCKETBASE_URL);
      clientPb.autoCancellation(false);
      clientPb.authStore.loadFromCookie(cookieHeader);

      if (
        clientPb.authStore.isValid &&
        (clientPb.authStore.isSuperuser ||
          clientPb.authStore.isAdmin ||
          clientPb.authStore.record?.collectionName === '_superusers')
      ) {
        return clientPb;
      }
    }
  } catch {}

  try {
    const serverPb = await getServerAdminPb();
    if (
      serverPb.authStore.isValid &&
      (serverPb.authStore.isSuperuser ||
        serverPb.authStore.isAdmin ||
        serverPb.authStore.record?.collectionName === '_superusers')
    ) {
      return serverPb;
    }
  } catch (err) {
    console.warn('⚠️ Error al obtener server admin pb:', err);
  }

  return null;
}

/**
 * GET /api/admin/holiday-greeting
 * Devuelve el conteo de destinatarios únicos (artistas, profesionales, entrevistados con email visible, usuarios)
 * y el estado actual de programación del correo de Fiestas (24/12 08:00 GMT-3).
 */
export async function GET() {
  try {
    const adminPb = await getAuthenticatedAdminPb();
    if (!adminPb) {
      return NextResponse.json(
        { success: false, error: 'No autorizado como superusuario' },
        { status: 401 }
      );
    }

    const [{ breakdown }, { state }] = await Promise.all([
      collectHolidayRecipients(adminPb),
      getHolidayCampaignState(adminPb),
    ]);

    return NextResponse.json({
      success: true,
      breakdown,
      campaign: state,
      defaultScheduledFor: HOLIDAY_DEFAULT_SCHEDULED_FOR,
    });
  } catch (err: any) {
    console.error('❌ Error en GET /api/admin/holiday-greeting:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Error consultando destinatarios' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/holiday-greeting
 * Acciones:
 * - send_test: envía vista previa real a un correo de prueba
 * - schedule: programa en Resend (scheduledAt = 24/12 08:00 GMT-3) con fallback automático a Cron
 * - schedule_cron: guarda programación automática por Cron (incluye nuevos registros hasta el 24/12)
 * - send_now: envía inmediatamente a toda la base deduplicada
 */
export async function POST(req: NextRequest) {
  try {
    const adminPb = await getAuthenticatedAdminPb();
    if (!adminPb) {
      return NextResponse.json(
        { success: false, error: 'No autorizado como superusuario' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      action,
      testEmail,
      scheduledFor = HOLIDAY_DEFAULT_SCHEDULED_FOR,
      newYear = HOLIDAY_DEFAULT_NEW_YEAR,
    } = body || {};

    // 1. Enviar correo de prueba
    if (action === 'send_test') {
      const cleanTest = typeof testEmail === 'string' ? testEmail.trim().toLowerCase() : '';
      if (!cleanTest || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTest)) {
        return NextResponse.json(
          { success: false, error: 'Ingresá un correo electrónico de prueba válido.' },
          { status: 400 }
        );
      }

      const res = await sendHolidayGreetingEmails(
        [{ email: cleanTest, name: 'Guta Flores (Vista Previa)' }],
        { newYear }
      );

      return NextResponse.json({
        success: res.success,
        sentCount: res.sentCount,
        error: res.error,
        message: res.success
          ? `Correo festivo de prueba enviado a ${cleanTest}.`
          : res.error || 'No se pudo enviar el correo de prueba.',
      });
    }

    const [{ recipients, breakdown }, { recordId, state: prevState }] =
      await Promise.all([
        collectHolidayRecipients(adminPb),
        getHolidayCampaignState(adminPb),
      ]);

    if (recipients.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No se encontraron destinatarios con correo válido.' },
        { status: 400 }
      );
    }

    // 2. Programar vía Cron (arma la campaña en PocketBase para dispararse el 24/12 a las 08:00 GMT-3)
    if (action === 'schedule_cron') {
      const nextState: HolidayCampaignState = {
        ...prevState,
        status: 'scheduled_cron',
        scheduledFor,
        newYear,
        totalUnique: recipients.length,
        updatedAt: new Date().toISOString(),
        lastError: undefined,
      };
      await saveHolidayCampaignState(adminPb, recordId, nextState);

      return NextResponse.json({
        success: true,
        mode: 'cron',
        campaign: nextState,
        breakdown,
        message: `¡Programado automáticamente para el 24/12 a las 08:00 (GMT-3)! Se enviará a ${recipients.length} destinatarios actuales (+ nuevos registros que se sumen hasta esa fecha).`,
      });
    }

    // 3. Programar en Resend con scheduledAt (24/12 08:00 GMT-3 = 11:00 UTC) con fallback inteligente a Cron
    if (action === 'schedule') {
      const targetTs = Date.parse(scheduledFor);
      if (isNaN(targetTs) || targetTs <= Date.now() + 60_000) {
        return NextResponse.json(
          {
            success: false,
            error:
              'La fecha programada debe ser futura. Verificá que sea posterior a la hora actual.',
          },
          { status: 400 }
        );
      }

      const res = await sendHolidayGreetingEmails(recipients, {
        scheduledAt: scheduledFor,
        newYear,
      });

      if (res.schedulingUnsupported) {
        // Fallback automático a Cron en servidor si el plan/ventana de Resend no admite scheduledAt
        const fallbackState: HolidayCampaignState = {
          ...prevState,
          status: 'scheduled_cron',
          scheduledFor,
          newYear,
          totalUnique: recipients.length,
          updatedAt: new Date().toISOString(),
          lastError: `Resend scheduledAt no disponible (${res.error}); activado respaldo automático por Cron.`,
        };
        await saveHolidayCampaignState(adminPb, recordId, fallbackState);

        return NextResponse.json({
          success: true,
          mode: 'cron_fallback',
          campaign: fallbackState,
          breakdown,
          message: `Resend no permitió programación directa (${res.error}), por lo que quedó programado automáticamente vía Cron del servidor para el 24/12 a las 08:00 (GMT-3) (${recipients.length} destinatarios).`,
        });
      }

      const nextState: HolidayCampaignState = {
        ...prevState,
        status: res.success ? 'scheduled_resend' : prevState.status,
        scheduledFor,
        newYear,
        scheduledCount: res.scheduledCount,
        failedCount: res.failedCount,
        totalUnique: recipients.length,
        updatedAt: new Date().toISOString(),
        lastError: res.error,
      };
      await saveHolidayCampaignState(adminPb, recordId, nextState);

      return NextResponse.json({
        success: res.success,
        mode: 'resend',
        campaign: nextState,
        breakdown,
        scheduledCount: res.scheduledCount,
        failedCount: res.failedCount,
        error: res.error,
        message: res.success
          ? `¡Listo! Se programaron ${res.scheduledCount} correos en Resend para el 24/12 a las 08:00 (GMT-3).`
          : res.error || 'No se pudieron programar los correos en Resend.',
      });
    }

    // 4. Enviar inmediatamente ahora
    if (action === 'send_now') {
      const res = await sendHolidayGreetingEmails(recipients, { newYear });
      const nextState: HolidayCampaignState = {
        ...prevState,
        status: res.success ? 'sent' : prevState.status,
        scheduledFor,
        newYear,
        sentAt: res.success ? new Date().toISOString() : prevState.sentAt,
        sentCount: res.sentCount,
        failedCount: res.failedCount,
        totalUnique: recipients.length,
        updatedAt: new Date().toISOString(),
        lastError: res.error,
      };
      await saveHolidayCampaignState(adminPb, recordId, nextState);

      return NextResponse.json({
        success: res.success,
        mode: 'immediate',
        campaign: nextState,
        breakdown,
        sentCount: res.sentCount,
        failedCount: res.failedCount,
        error: res.error,
        message: res.success
          ? `¡Saludo de Fiestas enviado exitosamente a ${res.sentCount} destinatarios únicos!`
          : res.error || 'No se pudo completar el envío inmediato.',
      });
    }

    return NextResponse.json(
      { success: false, error: 'Acción no reconocida' },
      { status: 400 }
    );
  } catch (err: any) {
    console.error('❌ Error en POST /api/admin/holiday-greeting:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Error procesando campaña festiva' },
      { status: 500 }
    );
  }
}
