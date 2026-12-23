import PocketBase from 'pocketbase';
import { getServerAdminPb } from '@/lib/pocketbase';

const BANNED_EMAILS_KEY = 'banned_emails';

export interface BannedEmailEntry {
  email: string;
  name?: string;
  reason?: string;
  bannedAt: string;
}

/**
 * Fallback estático para garantizar que correos críticos bloqueados sigan
 * rechazándose incluso si hay un error transitorio al leer site_settings.
 */
const STATIC_BANNED_EMAILS: string[] = ['msmplay@gmail.com'];

/**
 * Normaliza un email para comparar bloqueos.
 * Para Gmail/Googlemail, ignora puntos y sufijos "+alias" en la parte local.
 */
export function normalizeEmailForBan(rawEmail: string): string {
  const cleaned = String(rawEmail || '').trim().toLowerCase();
  const atIdx = cleaned.indexOf('@');
  if (atIdx <= 0) return cleaned;

  let local = cleaned.slice(0, atIdx);
  let domain = cleaned.slice(atIdx + 1);

  if (domain === 'googlemail.com') {
    domain = 'gmail.com';
  }

  if (domain === 'gmail.com') {
    const plusIdx = local.indexOf('+');
    if (plusIdx !== -1) {
      local = local.slice(0, plusIdx);
    }
    local = local.replace(/\./g, '');
  }

  return `${local}@${domain}`;
}

async function readBannedEmailsRecord(adminPb: PocketBase): Promise<{
  recordId: string | null;
  entries: BannedEmailEntry[];
}> {
  try {
    const rec = await adminPb
      .collection('site_settings')
      .getFirstListItem(`key="${BANNED_EMAILS_KEY}"`, { requestKey: null });

    const parsed =
      typeof rec.data === 'string' ? JSON.parse(rec.data) : rec.data;

    const list: BannedEmailEntry[] = Array.isArray(parsed)
      ? parsed
          .map((item: any) => {
            if (typeof item === 'string') {
              return { email: item.trim().toLowerCase(), bannedAt: '' };
            }
            if (item && typeof item.email === 'string') {
              return {
                email: item.email.trim().toLowerCase(),
                name: item.name || undefined,
                reason: item.reason || undefined,
                bannedAt: item.bannedAt || '',
              };
            }
            return null;
          })
          .filter(Boolean) as BannedEmailEntry[]
      : [];

    return { recordId: rec.id, entries: list };
  } catch {
    return { recordId: null, entries: [] };
  }
}

async function saveBannedEmailsRecord(
  adminPb: PocketBase,
  recordId: string | null,
  entries: BannedEmailEntry[]
): Promise<void> {
  const payload = {
    key: BANNED_EMAILS_KEY,
    data: JSON.stringify(entries),
  };

  if (recordId) {
    await adminPb
      .collection('site_settings')
      .update(recordId, payload, { requestKey: null });
  } else {
    await adminPb
      .collection('site_settings')
      .create(payload, { requestKey: null });
  }
}

export async function getBannedEmails(
  existingAdminPb?: PocketBase
): Promise<BannedEmailEntry[]> {
  const adminPb = existingAdminPb || (await getServerAdminPb());
  const { entries } = await readBannedEmailsRecord(adminPb);

  const seen = new Set(entries.map((e) => normalizeEmailForBan(e.email)));
  const merged = [...entries];

  for (const staticEmail of STATIC_BANNED_EMAILS) {
    const norm = normalizeEmailForBan(staticEmail);
    if (!seen.has(norm)) {
      merged.push({
        email: staticEmail.trim().toLowerCase(),
        reason: 'Bloqueado por administración',
        bannedAt: '',
      });
      seen.add(norm);
    }
  }

  return merged;
}

export async function isEmailBanned(
  rawEmail: string,
  existingAdminPb?: PocketBase
): Promise<boolean> {
  const normalizedTarget = normalizeEmailForBan(rawEmail);
  if (!normalizedTarget) return false;

  // Chequeo rápido contra lista estática
  for (const staticEmail of STATIC_BANNED_EMAILS) {
    if (normalizeEmailForBan(staticEmail) === normalizedTarget) {
      return true;
    }
  }

  try {
    const adminPb = existingAdminPb || (await getServerAdminPb());
    const { entries } = await readBannedEmailsRecord(adminPb);
    return entries.some(
      (entry) => normalizeEmailForBan(entry.email) === normalizedTarget
    );
  } catch (err: any) {
    console.warn('⚠️ Error verificando banned_emails:', err?.message);
    return false;
  }
}

export async function banEmail(
  rawEmail: string,
  options?: { name?: string; reason?: string; adminPb?: PocketBase }
): Promise<BannedEmailEntry[]> {
  const cleanEmail = String(rawEmail || '').trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Email inválido');
  }

  const adminPb = options?.adminPb || (await getServerAdminPb());
  const { recordId, entries } = await readBannedEmailsRecord(adminPb);
  const targetNorm = normalizeEmailForBan(cleanEmail);

  const alreadyExists = entries.some(
    (e) => normalizeEmailForBan(e.email) === targetNorm
  );

  if (!alreadyExists) {
    entries.push({
      email: cleanEmail,
      name: options?.name?.trim() || undefined,
      reason: options?.reason?.trim() || 'Bloqueado por administración',
      bannedAt: new Date().toISOString(),
    });
    await saveBannedEmailsRecord(adminPb, recordId, entries);
  }

  return entries;
}

export async function unbanEmail(
  rawEmail: string,
  existingAdminPb?: PocketBase
): Promise<BannedEmailEntry[]> {
  const targetNorm = normalizeEmailForBan(rawEmail);
  const adminPb = existingAdminPb || (await getServerAdminPb());
  const { recordId, entries } = await readBannedEmailsRecord(adminPb);
  const filtered = entries.filter(
    (e) => normalizeEmailForBan(e.email) !== targetNorm
  );
  await saveBannedEmailsRecord(adminPb, recordId, filtered);
  return filtered;
}
