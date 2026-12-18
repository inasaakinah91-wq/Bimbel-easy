export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDateId(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function currentTimeHm(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatMonthId(monthStr: string): string {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '-';
  const parsed = new Date(`${monthStr}-01T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return monthStr;
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateWithWeekdayId(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function getMonthDaysList(monthStr: string): Array<{ date: string; dayNum: number }> {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return [];
  const [yStr, mStr] = monthStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return [];
  const daysCount = new Date(year, month, 0).getDate();
  const list: Array<{ date: string; dayNum: number }> = [];
  for (let d = 1; d <= daysCount; d++) {
    list.push({
      date: `${yStr}-${mStr}-${String(d).padStart(2, '0')}`,
      dayNum: d,
    });
  }
  return list;
}

export function buildTutorQrValue(tutorId: string): string {
  return `BIMBLEEASY-TUTOR:${tutorId}`;
}

export function parseTutorQrValue(raw: string): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('BIMBLEEASY-TUTOR:')) {
    const id = trimmed.slice('BIMBLEEASY-TUTOR:'.length).trim();
    return /^[a-zA-Z0-9_-]{1,128}$/.test(id) ? id : null;
  }
  if (/^[a-zA-Z0-9_-]{1,128}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function downloadCsvFile(filename: string, rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const text = String(cell ?? '');
    if (/[",\n\r;]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };
  const csvContent =
    '\uFEFF' + rows.map((row) => row.map(escapeCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function sanitizeText(value: string, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

export function sanitizeWhatsapp(value: string): string {
  return (value ?? '')
    .replace(/[^0-9+\-\s()]/g, '')
    .trim()
    .slice(0, 25);
}

export function normalizeWhatsappForLink(phone: string): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('62')) {
    return digits;
  }
  return digits;
}

export function buildWhatsappLink(phone: string, message?: string): string {
  const normalized = normalizeWhatsappForLink(phone);
  if (!normalized) return '';
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${normalized}${query}`;
}

export function emailToAssignmentId(email: string): string {
  return (email ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 128);
}

export function generateDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'doc';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}_${Date.now()}_${rand}`;
}

export const ROLE_LABELS: Record<'admin' | 'tutor' | 'parent', string> = {
  admin: 'Admin Pengelola',
  tutor: 'Tutor Pengajar',
  parent: 'Orang Tua / Wali',
};

export const BILLING_SCHEME_LABELS: Record<'per_bulan' | 'per_pertemuan', string> = {
  per_bulan: 'Per Bulan',
  per_pertemuan: 'Per Pertemuan',
};

export const ATTENDANCE_STATUS_LABELS: Record<'hadir' | 'izin' | 'sakit' | 'alpa', string> = {
  hadir: 'Hadir',
  izin: 'Izin',
  sakit: 'Sakit',
  alpa: 'Alpa',
};

export const TUTOR_ATTENDANCE_STATUS_LABELS: Record<
  'hadir' | 'terlambat' | 'izin' | 'sakit',
  string
> = {
  hadir: 'Hadir',
  terlambat: 'Terlambat',
  izin: 'Izin',
  sakit: 'Sakit',
};

export const TUTOR_ATTENDANCE_METHOD_LABELS: Record<'qr_scan' | 'manual', string> = {
  qr_scan: 'Scan Barcode QR',
  manual: 'Input Manual',
};

export const ASSESSMENT_TYPE_LABELS: Record<'latihan' | 'kuis' | 'evaluasi_bulanan' | 'tryout', string> = {
  latihan: 'Latihan Harian',
  kuis: 'Kuis',
  evaluasi_bulanan: 'Evaluasi Bulanan',
  tryout: 'Tryout',
};

export const SPP_STATUS_LABELS: Record<'belum_lunas' | 'cicilan' | 'lunas', string> = {
  belum_lunas: 'Belum Lunas',
  cicilan: 'Cicilan',
  lunas: 'Lunas',
};

export const PAYMENT_METHOD_LABELS: Record<'tunai' | 'transfer' | 'qris' | 'belum_bayar', string> = {
  tunai: 'Tunai',
  transfer: 'Transfer Bank',
  qris: 'QRIS',
  belum_bayar: 'Belum Bayar',
};
