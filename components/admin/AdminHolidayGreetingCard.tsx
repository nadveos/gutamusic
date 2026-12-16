'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  CalendarClock,
  Send,
  Eye,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Music2,
  Headphones,
  Mic2,
  Users,
  Mail,
} from 'lucide-react';

interface ExtractedInterviewEmail {
  email: string;
  interviewTitle: string;
  artistName: string;
}

interface HolidayBreakdown {
  totalUnique: number;
  artistsCount: number;
  professionalsCount: number;
  intervieweesCount: number;
  usersCount: number;
  applicationsCount: number;
  extractedInterviewEmails: ExtractedInterviewEmail[];
}

interface HolidayCampaign {
  status: 'draft' | 'scheduled_resend' | 'scheduled_cron' | 'sending' | 'sent';
  scheduledFor: string;
  newYear: number;
  updatedAt?: string;
  sentAt?: string;
  sentCount?: number;
  scheduledCount?: number;
  failedCount?: number;
  totalUnique?: number;
  lastError?: string;
}

export const AdminHolidayGreetingCard: React.FC = () => {
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [breakdown, setBreakdown] = useState<HolidayBreakdown | null>(null);
  const [campaign, setCampaign] = useState<HolidayCampaign | null>(null);

  const [showPreview, setShowPreview] = useState(false);
  const [showInterviewEmails, setShowInterviewEmails] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [busyAction, setBusyAction] = useState<
    null | 'test' | 'schedule' | 'schedule_cron' | 'send_now'
  >(null);
  const [resultBanner, setResultBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingInfo(true);
    try {
      const res = await fetch('/api/admin/holiday-greeting');
      const data = await res.json();
      if (data.success) {
        setBreakdown(data.breakdown || null);
        setCampaign(data.campaign || null);
      }
    } catch {
      // Silencioso en carga inicial
    } finally {
      setLoadingInfo(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const runAction = async (
    action: 'send_test' | 'schedule' | 'schedule_cron' | 'send_now',
    busyKey: 'test' | 'schedule' | 'schedule_cron' | 'send_now'
  ) => {
    if (
      action === 'send_now' &&
      !confirm(
        `¿Seguro que querés enviar AHORA MISMO el saludo de Fiestas a ${breakdown?.totalUnique || 'todos los'} destinatarios sin esperar al 24/12 a las 08:00?`
      )
    ) {
      return;
    }

    setBusyAction(busyKey);
    setResultBanner(null);

    try {
      const res = await fetch('/api/admin/holiday-greeting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          testEmail: action === 'send_test' ? testEmail : undefined,
          scheduledFor: '2026-12-24T08:00:00-03:00',
          newYear: 2027,
        }),
      });
      const data = await res.json();

      if (data.breakdown) setBreakdown(data.breakdown);
      if (data.campaign) setCampaign(data.campaign);

      if (data.success) {
        setResultBanner({
          type: 'success',
          text: data.message || 'Acción completada con éxito.',
        });
      } else {
        setResultBanner({
          type: 'error',
          text: data.error || 'No se pudo completar la operación.',
        });
      }
    } catch (err: any) {
      setResultBanner({
        type: 'error',
        text: err?.message || 'Error de conexión al servidor.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const statusBadge = () => {
    if (!campaign) return null;
    if (campaign.status === 'scheduled_resend') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#93a887]/15 text-[#93a887] border border-[#93a887]/40">
          <CheckCircle2 className="w-3 h-3" />
          Programado en Resend ({campaign.scheduledCount || campaign.totalUnique || 0}) • 24/12 08:00 GMT-3
        </span>
      );
    }
    if (campaign.status === 'scheduled_cron') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#e6cca0]/15 text-[#e6cca0] border border-[#e6cca0]/40">
          <CalendarClock className="w-3 h-3" />
          Programado vía Cron • 24/12 08:00 GMT-3
        </span>
      );
    }
    if (campaign.status === 'sent') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#5ce487]/15 text-[#5ce487] border border-[#5ce487]/40">
          <CheckCircle2 className="w-3 h-3" />
          Enviado ({campaign.sentCount || 0} correos)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#d97d64]/15 text-[#e6cca0] border border-[#e6cca0]/35">
        <CalendarClock className="w-3 h-3" />
        Listo para programar: 24/12 • 08:00 GMT-3
      </span>
    );
  };

  return (
    <div className="natural-card p-5 rounded-2xl border border-[#e6cca0]/45 bg-gradient-to-br from-[#231d19] via-[#181920] to-[#151b18] space-y-4 shadow-xl shadow-[#e6cca0]/5">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#e6cca0]/15 border border-[#e6cca0]/40 text-[#e6cca0] flex items-center justify-center flex-shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-[#f3f1ec]">
                Email Festivo: Nochebuena, Navidad y Año Nuevo 2027 🎄✨
              </h3>
              {statusBadge()}
            </div>
            <p className="text-xs text-[#aba79e] leading-relaxed">
              Saludo de agradecimiento para todos los{' '}
              <strong className="text-[#d97d64]">artistas</strong>,{' '}
              <strong className="text-[#93a887]">profesionales</strong> y{' '}
              <strong className="text-[#e6cca0]">
                personas entrevistadas (incluyendo emails visibles detectados en entrevistas)
              </strong>
              . Programación exacta: <strong className="text-[#f3f1ec]">24/12/2026 a las 08:00 hs (GMT-3)</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={loadStatus}
            disabled={loadingInfo}
            title="Recalcular destinatarios"
            className="p-2.5 rounded-xl bg-[#20222a] hover:bg-[#2a2d37] text-[#aba79e] hover:text-[#f3f1ec] border border-[#343746] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingInfo ? 'animate-spin text-[#e6cca0]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="px-3.5 py-2.5 rounded-xl bg-[#20222a] hover:bg-[#2a2d37] text-[#e6cca0] border border-[#343746] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showPreview ? 'Ocultar Plantilla' : 'Ver Plantilla'}</span>
          </button>

          <button
            type="button"
            onClick={() => runAction('schedule', 'schedule')}
            disabled={busyAction !== null}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#e6cca0] to-[#d97d64] hover:opacity-95 text-[#121316] font-black text-xs transition-all flex items-center gap-2 shadow-lg shadow-[#e6cca0]/15 disabled:opacity-50 active:scale-95 cursor-pointer"
          >
            {busyAction === 'schedule' ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Programando para 24/12 08:00...</span>
              </>
            ) : (
              <>
                <CalendarClock className="w-4 h-4" />
                <span>
                  Programar 24/12 • 08:00 GMT-3
                  {breakdown ? ` (${breakdown.totalUnique})` : ''}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Desglose de destinatarios */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
        <div className="p-3 rounded-xl bg-[#141519]/90 border border-[#2a2c35] flex items-center gap-2.5">
          <Users className="w-4 h-4 text-[#e6cca0] shrink-0" />
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#8c887f] block">
              Total Únicos
            </span>
            <span className="text-sm font-black text-[#f3f1ec]">
              {loadingInfo ? '—' : breakdown?.totalUnique ?? 0}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#141519]/90 border border-[#2a2c35] flex items-center gap-2.5">
          <Music2 className="w-4 h-4 text-[#d97d64] shrink-0" />
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#8c887f] block">
              Artistas
            </span>
            <span className="text-sm font-black text-[#d97d64]">
              {loadingInfo ? '—' : breakdown?.artistsCount ?? 0}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#141519]/90 border border-[#2a2c35] flex items-center gap-2.5">
          <Headphones className="w-4 h-4 text-[#93a887] shrink-0" />
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#8c887f] block">
              Profesionales
            </span>
            <span className="text-sm font-black text-[#93a887]">
              {loadingInfo ? '—' : breakdown?.professionalsCount ?? 0}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#141519]/90 border border-[#2a2c35] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Mic2 className="w-4 h-4 text-[#e6cca0] shrink-0" />
            <div>
              <span className="text-[10px] uppercase tracking-wider text-[#8c887f] block">
                Entrevistados
              </span>
              <span className="text-sm font-black text-[#e6cca0]">
                {loadingInfo ? '—' : breakdown?.intervieweesCount ?? 0}
              </span>
            </div>
          </div>
          {breakdown && breakdown.extractedInterviewEmails.length > 0 && (
            <button
              type="button"
              onClick={() => setShowInterviewEmails((v) => !v)}
              className="text-[10px] font-bold text-[#e6cca0] underline cursor-pointer"
            >
              {showInterviewEmails ? 'Ocultar' : `Ver (${breakdown.extractedInterviewEmails.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Lista de emails visibles encontrados en entrevistas (si existen) */}
      {showInterviewEmails && breakdown && breakdown.extractedInterviewEmails.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[#131418] border border-[#2d303d] space-y-2 text-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#e6cca0] block">
            Emails visibles detectados en Entrevistas ({breakdown.extractedInterviewEmails.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {breakdown.extractedInterviewEmails.map((item) => (
              <span
                key={item.email}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1d1f28] border border-[#313545] text-[11px] text-[#f3f1ec]"
              >
                <Mail className="w-3 h-3 text-[#e6cca0]" />
                <strong>{item.artistName}:</strong> {item.email}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Barra de prueba + opciones adicionales */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1 border-t border-[#282b36]">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="tu-email@ejemplo.com para enviarte prueba..."
            className="flex-1 px-3 py-2 rounded-xl bg-[#141519] border border-[#2e313d] text-xs text-[#f3f1ec] placeholder-[#78746c] focus:outline-none focus:border-[#e6cca0]"
          />
          <button
            type="button"
            onClick={() => runAction('send_test', 'test')}
            disabled={busyAction !== null || !testEmail.trim()}
            className="px-3.5 py-2 rounded-xl bg-[#242630] hover:bg-[#2e3140] text-[#f3f1ec] border border-[#383b4a] text-xs font-bold transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            {busyAction === 'test' ? 'Enviando...' : 'Enviar Prueba'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runAction('schedule_cron', 'schedule_cron')}
            disabled={busyAction !== null}
            title="Arma el disparo automático vía Cron del servidor el 24/12 a las 08:00 GMT-3 (incluye artistas que se registren hasta esa fecha)"
            className="px-3 py-2 rounded-xl bg-[#1e212a] hover:bg-[#282c38] text-[#e6cca0] border border-[#35394a] text-[11px] font-bold transition-colors disabled:opacity-45 cursor-pointer"
          >
            {busyAction === 'schedule_cron' ? 'Guardando...' : 'Programar vía Cron'}
          </button>

          <button
            type="button"
            onClick={() => runAction('send_now', 'send_now')}
            disabled={busyAction !== null}
            className="px-3 py-2 rounded-xl bg-[#271b1c] hover:bg-[#362224] text-[#d97d64] border border-[#523033] text-[11px] font-bold transition-colors disabled:opacity-45 flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3 h-3" />
            <span>{busyAction === 'send_now' ? 'Enviando...' : 'Enviar Ahora'}</span>
          </button>
        </div>
      </div>

      {/* Resultado */}
      {resultBanner && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold ${
            resultBanner.type === 'success'
              ? 'bg-[#18231c] border-[#3a5840] text-[#86efac]'
              : 'bg-[#291819] border-[#632f34] text-[#fca5a5]'
          }`}
        >
          <div className="flex items-center gap-2">
            {resultBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{resultBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setResultBanner(null)}
            className="text-[#aba79e] hover:text-[#f3f1ec]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Vista previa de la plantilla festiva */}
      {showPreview && (
        <div className="p-5 rounded-2xl bg-[#121316] border border-[#2d2f38] space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-[#262830] pb-2.5">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-[#e6cca0] block">
                Vista Previa — Email de Fiestas (24/12 • 08:00 GMT-3)
              </span>
              <span className="text-[11px] text-[#aba79e]">
                <strong>Asunto:</strong> ✨ ¡Felices Fiestas! Gracias por ser parte de GUTA MÚSICA — Navidad y Año Nuevo 2027 🎄
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="text-[#8c887f] hover:text-[#f3f1ec]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-w-xl mx-auto bg-[#1a1b20] border border-[#2d2f38] rounded-2xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-gradient-to-r from-[#24252c] to-[#1a1b20] border-b border-[#2d2f38] flex items-center justify-between">
              <span className="text-sm font-black tracking-widest text-[#f3f1ec]">
                GUTA <span className="text-[#d97d64]">MÚSICA</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#e6cca0]/10 text-[#e6cca0] border border-[#e6cca0]/25">
                Portal Artistas
              </span>
            </div>

            <div className="p-6 space-y-4 text-[#aba79e] leading-relaxed">
              <div className="text-center">
                <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#e6cca0] bg-[#e6cca0]/15 border border-[#e6cca0]/35 px-3 py-1 rounded-full">
                  ✨ Nochebuena • Navidad • Año Nuevo 2027 ✨
                </span>
                <h4 className="text-lg font-black text-[#f3f1ec] mt-3">
                  ¡Felices Fiestas, <span className="text-[#e6cca0]">[Nombre]</span>! 🎄🎶
                </h4>
                <p className="text-xs text-[#d6d3cb] mt-2">
                  En esta <strong className="text-[#e6cca0]">Nochebuena</strong>,{' '}
                  <strong className="text-[#f3f1ec]">Navidad</strong> y a las puertas del{' '}
                  <strong className="text-[#d97d64]">Año Nuevo 2027</strong>, queremos decirte algo muy simple y profundo:{' '}
                  <strong className="text-[#f3f1ec]">¡GRACIAS!</strong>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-[#241e1d] via-[#1d1f27] to-[#19211d] border border-[#e6cca0]/30 space-y-2.5 text-xs">
                <p className="text-[#f3f1ec]">
                  Este año <strong className="text-[#e6cca0]">GUTA MÚSICA</strong> creció y cruzó fronteras gracias a cada{' '}
                  <strong className="text-[#d97d64]">artista y banda independiente</strong>, cada{' '}
                  <strong className="text-[#93a887]">profesional de la música</strong> y cada{' '}
                  <strong className="text-[#e6cca0]">persona entrevistada</strong> que nos abrió las puertas de su historia, su estudio y sus canciones.
                </p>
                <p>
                  Te deseamos una Nochebuena llena de abrazos y música compartida, una Navidad en paz junto a los tuyos y un 2027 repleto de escenarios, lanzamientos y sueños cumplidos.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#202229] border border-[#323542] border-l-4 border-l-[#e6cca0]">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#e6cca0] block mb-1">
                  🌟 Homenaje en Portada
                </span>
                <p className="text-xs text-[#d6d3cb]">
                  Preparamos un destacado especial en la portada de GUTA MÚSICA celebrando a los artistas, profesionales y entrevistados que fueron parte de este gran año.
                </p>
              </div>

              <p className="text-center text-xs text-[#aba79e]">
                Con todo nuestro cariño y agradecimiento,<br />
                <strong className="text-[#f3f1ec]">Guta Flores &amp; Equipo de GUTA MÚSICA</strong>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
