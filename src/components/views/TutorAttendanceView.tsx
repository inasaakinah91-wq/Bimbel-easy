import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import {
  CalendarDays,
  CalendarRange,
  Camera,
  CheckCircle2,
  Download,
  IdCard,
  ListChecks,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  buildTutorQrValue,
  currentMonthIso,
  currentTimeHm,
  downloadCsvFile,
  formatDateId,
  formatDateWithWeekdayId,
  formatMonthId,
  getMonthDaysList,
  parseTutorQrValue,
  todayIsoDate,
  TUTOR_ATTENDANCE_METHOD_LABELS,
  TUTOR_ATTENDANCE_STATUS_LABELS,
} from '../../lib/utils';
import {
  ensureTutorProfileForAccount,
  removeTutorAttendance,
  saveTutorAttendance,
} from '../../services/bimbelService';
import {
  BimbelSettings,
  FIELD_LIMITS,
  Tutor,
  TutorAttendanceRecord,
  TutorAttendanceStatus,
  UserAccount,
} from '../../types/bimbel';

interface TutorAttendanceViewProps {
  tutorAttendance: TutorAttendanceRecord[];
  tutors: Tutor[];
  settings?: BimbelSettings;
  userProfile: UserAccount;
  autoOpenScan?: boolean;
  onConsumeAutoOpen?: () => void;
  onRefresh: () => Promise<void>;
}

interface MonthlyTutorSummary {
  tutorId: string;
  tutorName: string;
  subject: string;
  hadir: number;
  terlambat: number;
  izin: number;
  sakit: number;
  qrCount: number;
  manualCount: number;
  total: number;
  rate: number;
}

interface TutorDateRecapGroup {
  date: string;
  hadir: number;
  terlambat: number;
  izin: number;
  sakit: number;
  records: TutorAttendanceRecord[];
}

const TUTOR_STATUS_SHORT_CODE: Record<TutorAttendanceStatus, string> = {
  hadir: 'H',
  terlambat: 'T',
  izin: 'I',
  sakit: 'S',
};

export function TutorAttendanceView({
  tutorAttendance,
  tutors,
  settings,
  userProfile,
  autoOpenScan,
  onConsumeAutoOpen,
  onRefresh,
}: TutorAttendanceViewProps) {
  const isAdmin = userProfile.role === 'admin';
  const [viewMode, setViewMode] = useState<'daily' | 'daily_recap' | 'monthly_recap' | 'cards'>('daily');
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [selectedMonth, setSelectedMonth] = useState(currentMonthIso());
  const [tutorFilter, setTutorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TutorAttendanceStatus>('all');

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [editing, setEditing] = useState<TutorAttendanceRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Manual form
  const [form, setForm] = useState({
    tutorId: '',
    date: todayIsoDate(),
    checkInTime: currentTimeHm(),
    status: 'hadir' as TutorAttendanceStatus,
    sessionNote: '',
  });

  // Scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanCodeInput, setScanCodeInput] = useState('');
  const [scanDefaultStatus, setScanDefaultStatus] = useState<TutorAttendanceStatus>('hadir');
  const [scanSessionNote, setScanSessionNote] = useState('');
  const [autoSaveOnScan, setAutoSaveOnScan] = useState(true);
  const [detectedTutor, setDetectedTutor] = useState<Tutor | null>(null);
  const [scanSuccessMsg, setScanSuccessMsg] = useState('');
  const [scanErrorMsg, setScanErrorMsg] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autoEnsuredRef = useRef(false);
  const [activatingTutor, setActivatingTutor] = useState(false);
  const scanRegionId = 'bimble-tutor-qr-reader';

  // Tutors allowed for current user
  const ownTutors = useMemo(() => {
    if (isAdmin) return tutors;
    return tutors.filter(
      (t) =>
        t.userId === userProfile.uid ||
        (t.email && t.email.toLowerCase() === userProfile.email.toLowerCase())
    );
  }, [tutors, isAdmin, userProfile.uid, userProfile.email]);

  const todayDate = todayIsoDate();
  const todayAttendanceByTutorId = useMemo(() => {
    const map = new Map<string, TutorAttendanceRecord>();
    for (const rec of tutorAttendance) {
      if (rec.date === todayDate && !map.has(rec.tutorId)) {
        map.set(rec.tutorId, rec);
      }
    }
    return map;
  }, [tutorAttendance, todayDate]);

  const existingManualForDay = useMemo(() => {
    if (editing || !form.tutorId || !form.date) return null;
    return (
      tutorAttendance.find((r) => r.tutorId === form.tutorId && r.date === form.date) || null
    );
  }, [tutorAttendance, editing, form.tutorId, form.date]);

  const handleActivateOwnTutorCard = async () => {
    if (isAdmin || activatingTutor) return;
    setActivatingTutor(true);
    setErrorMsg('');
    try {
      await ensureTutorProfileForAccount({
        email: userProfile.email,
        displayName: userProfile.displayName,
        whatsapp: userProfile.whatsapp,
        uid: userProfile.uid,
      });
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengaktifkan Kartu QR Tutor Anda.'
      );
    } finally {
      setActivatingTutor(false);
    }
  };

  useEffect(() => {
    if (
      !isAdmin &&
      userProfile.role === 'tutor' &&
      ownTutors.length === 0 &&
      !autoEnsuredRef.current
    ) {
      autoEnsuredRef.current = true;
      void handleActivateOwnTutorCard();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, userProfile.role, ownTutors.length]);

  const stopCamera = async () => {
    const inst = scannerRef.current;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
      } catch {
        // Ignore stop errors
      }
      try {
        inst.clear();
      } catch {
        // Ignore clear errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const openScanner = () => {
    setScanErrorMsg('');
    setScanSuccessMsg('');
    setCameraError('');
    setDetectedTutor(null);
    setScanCodeInput('');
    setScanSessionNote('');
    setScanDefaultStatus('hadir');
    setScanModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenScan) {
      openScanner();
      onConsumeAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenScan]);

  const closeScanner = async () => {
    await stopCamera();
    setScanModalOpen(false);
  };

  const handleDecodedValue = async (rawValue: string, bypassDebounce = false) => {
    const nowMs = Date.now();
    if (
      !bypassDebounce &&
      lastScannedRef.current.code === rawValue &&
      nowMs - lastScannedRef.current.at < 2500
    ) {
      return;
    }
    lastScannedRef.current = { code: rawValue, at: nowMs };

    setScanErrorMsg('');
    setScanSuccessMsg('');

    const tutorId = parseTutorQrValue(rawValue);
    if (!tutorId) {
      setScanErrorMsg('Kode QR tidak dikenali. Pastikan menggunakan Kartu QR Tutor Bimble Easy.');
      return;
    }

    const foundTutor = tutors.find((t) => t.id === tutorId);
    if (!foundTutor) {
      setScanErrorMsg(`Data tutor dengan ID "${tutorId}" tidak ditemukan.`);
      return;
    }

    if (!isAdmin) {
      const ownsRecord =
        foundTutor.userId === userProfile.uid ||
        (foundTutor.email && foundTutor.email.toLowerCase() === userProfile.email.toLowerCase());
      if (!ownsRecord) {
        setScanErrorMsg('Akun Tutor hanya dapat melakukan scan untuk Kartu QR milik sendiri.');
        return;
      }
    }

    setDetectedTutor(foundTutor);

    const alreadyToday = todayAttendanceByTutorId.get(foundTutor.id);
    if (alreadyToday) {
      setScanSuccessMsg(
        `Done · ${foundTutor.name} sudah absen hari ini (${alreadyToday.checkInTime} WIB · ${TUTOR_ATTENDANCE_STATUS_LABELS[alreadyToday.status]}).`
      );
      return;
    }

    if (autoSaveOnScan) {
      await recordQrAttendance(foundTutor);
    }
  };

  const recordQrAttendance = async (targetTutor: Tutor) => {
    setSaving(true);
    setScanErrorMsg('');
    try {
      const nowHm = currentTimeHm();
      const today = todayIsoDate();
      await saveTutorAttendance(
        targetTutor,
        {
          date: today,
          checkInTime: nowHm,
          status: scanDefaultStatus,
          method: 'qr_scan',
          sessionNote: scanSessionNote || 'Absen masuk via scan barcode QR',
        },
        userProfile.uid,
        isAdmin,
        null,
        userProfile.email
      );
      await onRefresh();
      setScanSuccessMsg(
        `Absensi QR berhasil dicatat: ${targetTutor.name} (${TUTOR_ATTENDANCE_STATUS_LABELS[scanDefaultStatus]} · ${nowHm} WIB)`
      );
      setScanCodeInput('');
    } catch (err) {
      setScanErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan absensi QR.');
    } finally {
      setSaving(false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setScanErrorMsg('');
    await stopCamera();

    try {
      const html5Qr = new Html5Qrcode(scanRegionId);
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          void handleDecodedValue(decodedText);
        },
        () => {
          // Ignore frame decode misses
        }
      );
      setCameraActive(true);
    } catch (err) {
      scannerRef.current = null;
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Kamera tidak dapat dibuka (${err.message}). Gunakan tombol Upload Gambar QR atau input kode di bawah.`
          : 'Kamera tidak tersedia di perangkat/browser ini. Gunakan Upload Gambar QR atau input kode di bawah.'
      );
    }
  };

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanErrorMsg('');
    setCameraError('');
    const wasRunning = cameraActive;
    if (wasRunning) {
      await stopCamera();
    }

    try {
      const fileScanner = new Html5Qrcode(scanRegionId);
      const decodedText = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      await handleDecodedValue(decodedText, true);
    } catch {
      setScanErrorMsg('QR Code tidak terbaca pada gambar tersebut. Pastikan gambar jelas.');
    }
  };

  const openManualCreate = (preselectedTutorId?: string, targetDate?: string) => {
    const activeDate = targetDate || selectedDate || todayIsoDate();
    setEditing(null);
    const defaultTutor = preselectedTutorId || ownTutors[0]?.id || tutors[0]?.id || '';
    setForm({
      tutorId: defaultTutor,
      date: activeDate,
      checkInTime: currentTimeHm(),
      status: 'hadir',
      sessionNote: '',
    });
    setErrorMsg('');
    setManualModalOpen(true);
  };

  const openEdit = (rec: TutorAttendanceRecord) => {
    setEditing(rec);
    setForm({
      tutorId: rec.tutorId,
      date: rec.date,
      checkInTime: rec.checkInTime,
      status: rec.status,
      sessionNote: rec.sessionNote,
    });
    setErrorMsg('');
    setManualModalOpen(true);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetTutor = tutors.find((t) => t.id === form.tutorId);
    if (!targetTutor) {
      setErrorMsg('Pilih tutor terlebih dahulu.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await saveTutorAttendance(
        targetTutor,
        {
          date: form.date,
          checkInTime: form.checkInTime,
          status: form.status,
          method: editing ? editing.method : 'manual',
          sessionNote: form.sessionNote,
        },
        userProfile.uid,
        isAdmin,
        editing,
        userProfile.email
      );
      await onRefresh();
      setManualModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan absensi tutor.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      await removeTutorAttendance(id);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadQrPng = (tutor: Tutor) => {
    const canvas = document.getElementById(`qr-canvas-${tutor.id}`) as HTMLCanvasElement | null;
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `qr-tutor-${tutor.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const dailyRecordByTutorId = useMemo(() => {
    const map = new Map<string, TutorAttendanceRecord>();
    for (const rec of tutorAttendance) {
      if (rec.date === selectedDate && !map.has(rec.tutorId)) {
        map.set(rec.tutorId, rec);
      }
    }
    return map;
  }, [tutorAttendance, selectedDate]);

  const dailyRosterRows = useMemo(() => {
    const targetTutors =
      tutorFilter === 'all' ? ownTutors : ownTutors.filter((t) => t.id === tutorFilter);

    const rows = targetTutors
      .map((t) => ({
        tutor: t,
        record: dailyRecordByTutorId.get(t.id) || null,
      }))
      .filter((item) => {
        if (statusFilter !== 'all') {
          return item.record?.status === statusFilter;
        }
        return item.tutor.active || Boolean(item.record);
      });

    const coveredIds = new Set(rows.map((r) => r.tutor.id));
    for (const rec of tutorAttendance) {
      if (
        rec.date === selectedDate &&
        (tutorFilter === 'all' || rec.tutorId === tutorFilter) &&
        (statusFilter === 'all' || rec.status === statusFilter) &&
        !coveredIds.has(rec.tutorId)
      ) {
        rows.push({
          tutor: {
            id: rec.tutorId,
            name: rec.tutorName,
            subject: rec.subject,
            whatsapp: '',
            email: rec.tutorEmail,
            bio: '',
            schedule: '',
            active: true,
            userId: '',
          },
          record: rec,
        });
      }
    }

    return rows.sort((a, b) => {
      if (statusFilter === 'all') {
        const aDone = a.record ? 1 : 0;
        const bDone = b.record ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
      }
      return a.tutor.name.localeCompare(b.tutor.name);
    });
  }, [ownTutors, tutorFilter, dailyRecordByTutorId, statusFilter, tutorAttendance, selectedDate]);

  const monthRecords = useMemo(() => {
    return tutorAttendance.filter((rec) => {
      if (selectedMonth && !rec.date.startsWith(selectedMonth)) return false;
      if (tutorFilter !== 'all' && rec.tutorId !== tutorFilter) return false;
      return true;
    });
  }, [tutorAttendance, selectedMonth, tutorFilter]);

  const monthDays = useMemo(() => getMonthDaysList(selectedMonth), [selectedMonth]);

  const matrixLookup = useMemo(() => {
    const map = new Map<string, TutorAttendanceRecord>();
    for (const rec of monthRecords) {
      map.set(`${rec.tutorId}__${rec.date}`, rec);
    }
    return map;
  }, [monthRecords]);

  const dateRecapGroups = useMemo<TutorDateRecapGroup[]>(() => {
    const map = new Map<string, TutorDateRecapGroup>();
    for (const rec of monthRecords) {
      let grp = map.get(rec.date);
      if (!grp) {
        grp = {
          date: rec.date,
          hadir: 0,
          terlambat: 0,
          izin: 0,
          sakit: 0,
          records: [],
        };
        map.set(rec.date, grp);
      }
      grp[rec.status] += 1;
      grp.records.push(rec);
    }
    return Array.from(map.values())
      .map((g) => ({
        ...g,
        records: [...g.records].sort((a, b) => a.tutorName.localeCompare(b.tutorName)),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthRecords]);

  const monthlyRecap = useMemo<MonthlyTutorSummary[]>(() => {
    const map = new Map<string, MonthlyTutorSummary>();
    const targetTutors =
      tutorFilter === 'all' ? ownTutors : ownTutors.filter((t) => t.id === tutorFilter);

    for (const t of targetTutors) {
      map.set(t.id, {
        tutorId: t.id,
        tutorName: t.name,
        subject: t.subject,
        hadir: 0,
        terlambat: 0,
        izin: 0,
        sakit: 0,
        qrCount: 0,
        manualCount: 0,
        total: 0,
        rate: 0,
      });
    }

    for (const rec of monthRecords) {
      let row = map.get(rec.tutorId);
      if (!row) {
        row = {
          tutorId: rec.tutorId,
          tutorName: rec.tutorName,
          subject: rec.subject,
          hadir: 0,
          terlambat: 0,
          izin: 0,
          sakit: 0,
          qrCount: 0,
          manualCount: 0,
          total: 0,
          rate: 0,
        };
        map.set(rec.tutorId, row);
      }
      row[rec.status] += 1;
      if (rec.method === 'qr_scan') {
        row.qrCount += 1;
      } else {
        row.manualCount += 1;
      }
      row.total += 1;
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        rate:
          item.total > 0
            ? Math.round(((item.hadir + item.terlambat) / item.total) * 100)
            : 0,
      }))
      .sort((a, b) => a.tutorName.localeCompare(b.tutorName));
  }, [ownTutors, monthRecords, tutorFilter]);

  const counts = useMemo(() => {
    const source =
      viewMode === 'daily'
        ? tutorAttendance.filter(
            (rec) =>
              rec.date === selectedDate &&
              (tutorFilter === 'all' || rec.tutorId === tutorFilter)
          )
        : monthRecords;
    return {
      hadir: source.filter((r) => r.status === 'hadir').length,
      terlambat: source.filter((r) => r.status === 'terlambat').length,
      izin: source.filter((r) => r.status === 'izin').length,
      sakit: source.filter((r) => r.status === 'sakit').length,
    };
  }, [viewMode, tutorAttendance, selectedDate, tutorFilter, monthRecords]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const bimbelTitle = settings?.bimbelName || 'Bimble Easy';

    if (viewMode === 'daily') {
      const rows: (string | number)[][] = [
        [`ABSENSI HARIAN TUTOR - ${bimbelTitle.toUpperCase()}`],
        [
          `Tanggal: ${formatDateWithWeekdayId(selectedDate)}`,
          `Dicetak oleh: ${userProfile.displayName}`,
          `Tanggal Unduh: ${formatDateId(todayIsoDate())}`,
        ],
        [],
        ['No', 'Nama Tutor', 'Bidang / Mapel', 'Status', 'Jam Masuk', 'Metode', 'Catatan Sesi'],
      ];
      dailyRosterRows.forEach((row, idx) => {
        rows.push([
          idx + 1,
          row.tutor.name,
          row.tutor.subject,
          row.record ? TUTOR_ATTENDANCE_STATUS_LABELS[row.record.status] : 'Belum Absen',
          row.record ? `${row.record.checkInTime} WIB` : '-',
          row.record ? TUTOR_ATTENDANCE_METHOD_LABELS[row.record.method] : '-',
          row.record?.sessionNote || '-',
        ]);
      });
      downloadCsvFile(`absensi-harian-tutor-${selectedDate}.csv`, rows);
      return;
    }

    const periodText = formatMonthId(selectedMonth);
    const rows: (string | number)[][] = [
      [`REKAP ABSENSI HARIAN & BULANAN TUTOR - ${bimbelTitle.toUpperCase()}`],
      [`Periode: ${periodText}`, `Dicetak oleh: ${userProfile.displayName}`, `Tanggal Unduh: ${formatDateId(todayIsoDate())}`],
      [],
      [`MATRIKS ABSENSI TUTOR PER TANGGAL (${periodText.toUpperCase()})`],
      ['Keterangan: H = Hadir, T = Terlambat, I = Izin, S = Sakit'],
      [
        'No',
        'Nama Tutor',
        'Bidang',
        ...monthDays.map((d) => String(d.dayNum)),
        'Hadir',
        'Terlambat',
        'Izin',
        'Sakit',
        'Total',
        'Kehadiran (%)',
      ],
    ];

    monthlyRecap.forEach((row, idx) => {
      const dayCells = monthDays.map((d) => {
        const rec = matrixLookup.get(`${row.tutorId}__${d.date}`);
        return rec ? TUTOR_STATUS_SHORT_CODE[rec.status] : '-';
      });
      rows.push([
        idx + 1,
        row.tutorName,
        row.subject,
        ...dayCells,
        row.hadir,
        row.terlambat,
        row.izin,
        row.sakit,
        row.total,
        row.total > 0 ? `${row.rate}%` : '-',
      ]);
    });

    rows.push([]);
    rows.push([`RINGKASAN PER TANGGAL BULAN ${periodText.toUpperCase()}`]);
    rows.push(['Tanggal', 'Hari & Tanggal', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Total Tutor']);
    dateRecapGroups.forEach((grp) => {
      rows.push([
        grp.date,
        formatDateWithWeekdayId(grp.date),
        grp.hadir,
        grp.terlambat,
        grp.izin,
        grp.sakit,
        grp.records.length,
      ]);
    });

    rows.push([]);
    rows.push([`RINCIAN ABSENSI TUTOR BULAN ${periodText.toUpperCase()}`]);
    rows.push(['Tanggal', 'Jam Masuk', 'Nama Tutor', 'Bidang', 'Metode', 'Status', 'Catatan Sesi']);

    monthRecords.forEach((rec) => {
      rows.push([
        rec.date,
        rec.checkInTime,
        rec.tutorName,
        rec.subject,
        TUTOR_ATTENDANCE_METHOD_LABELS[rec.method],
        TUTOR_ATTENDANCE_STATUS_LABELS[rec.status],
        rec.sessionNote || '-',
      ]);
    });

    downloadCsvFile(`rekap-harian-per-tanggal-tutor-${selectedMonth}.csv`, rows);
  };

  const jumpToDailyDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    setStatusFilter('all');
    setViewMode('daily');
  };

  return (
    <div className="space-y-6">
      {/* Formal Printable Letterhead */}
      <div className="print-only border-b-2 border-slate-900 pb-4 mb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {settings?.bimbelName || 'Bimble Easy'}
            </h1>
            <p className="text-xs text-slate-600">
              {settings?.address || 'Jl. Perjuangan, Kesambi'} · {settings?.city || 'Kota Cirebon'}
            </p>
            <p className="text-xs text-slate-600">
              WhatsApp Admin: {settings?.adminWhatsapp || '081323768698'}
            </p>
          </div>
          <div className="text-right">
            <div className="text-sm font-bold text-slate-900">
              {viewMode === 'cards'
                ? 'KARTU QR ABSENSI TUTOR'
                : viewMode === 'daily'
                ? 'ABSENSI HARIAN TUTOR'
                : viewMode === 'daily_recap'
                ? 'REKAPAN ABSENSI TUTOR PER TANGGAL'
                : 'REKAPAN ABSENSI TUTOR BULANAN'}
            </div>
            {viewMode === 'daily' ? (
              <div className="text-xs text-slate-600">
                Tanggal: {formatDateWithWeekdayId(selectedDate)}
              </div>
            ) : viewMode !== 'cards' ? (
              <div className="text-xs text-slate-600">Periode: {formatMonthId(selectedMonth)}</div>
            ) : null}
            <div className="text-xs text-slate-500">Dicetak: {formatDateId(todayIsoDate())}</div>
          </div>
        </div>
      </div>

      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Absensi Tutor (QR) &amp; Rekap Harian per Tanggal
          </h1>
          <p className="text-sm text-slate-600">
            Absen harian baru setiap hari lewat Scan QR atau manual, serta rekapan harian per tanggal dalam 1 bulan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-sky-700" />
            <span>{viewMode === 'cards' ? 'Cetak Kartu QR' : 'Cetak / PDF'}</span>
          </button>

          {viewMode !== 'cards' && (
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Download Excel</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openManualCreate(undefined, selectedDate)}
            disabled={ownTutors.length === 0 || activatingTutor}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-amber-100 border border-amber-300 hover:bg-amber-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-amber-800" />
            <span>Absen Manual</span>
          </button>

          <button
            type="button"
            onClick={openScanner}
            disabled={ownTutors.length === 0 || activatingTutor}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            <span>Scan Barcode QR</span>
          </button>
        </div>
      </div>

      {!isAdmin && ownTutors.length === 0 && (
        <div className="no-print bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-amber-900">
              {activatingTutor
                ? 'Menyiapkan Kartu QR Tutor Anda...'
                : 'Kartu QR Tutor Belum Terhubung'}
            </div>
            <p className="text-xs text-amber-800">
              {errorMsg
                ? errorMsg
                : `Akun tutor (${userProfile.email}) perlu Kartu QR aktif agar bisa melakukan scan barcode absensi.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleActivateOwnTutorCard()}
            disabled={activatingTutor}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4" />
            <span>{activatingTutor ? 'Mengaktifkan...' : 'Aktifkan Kartu QR Saya'}</span>
          </button>
        </div>
      )}

      {/* Mode Tabs + Contextual Date / Month Selector */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'daily'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Absen Harian</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('daily_recap')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'daily_recap'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Rekap Harian per Tanggal</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('monthly_recap')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'monthly_recap'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" />
            <span>Rekap Bulanan (1 Bulan)</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'cards'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <IdCard className="w-3.5 h-3.5" />
            <span>Kartu QR Tutor ({ownTutors.length})</span>
          </button>
        </div>

        {viewMode === 'daily' ? (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="tutor-att-date" className="text-xs font-semibold text-slate-600">
              Tanggal Absen:
            </label>
            <input
              id="tutor-att-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
            {selectedDate !== todayIsoDate() && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayIsoDate())}
                className="px-2.5 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg"
              >
                Hari Ini
              </button>
            )}
          </div>
        ) : viewMode !== 'cards' ? (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="tutor-att-month" className="text-xs font-semibold text-slate-600">
              Bulan:
            </label>
            <input
              id="tutor-att-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        ) : null}
      </div>

      {/* View Mode: QR ID Cards */}
      {viewMode === 'cards' ? (
        ownTutors.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {ownTutors.map((t) => {
              const qrValue = buildTutorQrValue(t.id);
              const todayRec = todayAttendanceByTutorId.get(t.id);
              return (
                <div
                  key={t.id}
                  className="print-card bg-white border border-sky-200 rounded-2xl p-5 flex flex-col items-center text-center space-y-3"
                >
                  <div className="w-full pb-2 border-b border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-display font-bold text-sky-700">
                      {settings?.bimbelName || 'Bimble Easy'}
                    </span>
                    {todayRec ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Done Hari Ini</span>
                      </span>
                    ) : (
                      <span className="text-slate-500">Kartu Absen Tutor</span>
                    )}
                  </div>

                  <div className="p-3 bg-white border border-slate-200 rounded-xl">
                    <QRCodeSVG value={qrValue} size={156} level="M" includeMargin />
                    <div className="hidden">
                      <QRCodeCanvas
                        id={`qr-canvas-${t.id}`}
                        value={qrValue}
                        size={320}
                        level="M"
                        includeMargin
                      />
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <h2 className="text-base font-bold text-slate-900">{t.name}</h2>
                    <div className="text-xs font-semibold text-sky-700">{t.subject}</div>
                    <div className="text-[11px] font-mono text-slate-400 break-all">{qrValue}</div>
                    {todayRec && (
                      <div className="text-[11px] font-medium text-emerald-700 pt-0.5">
                        Sudah absen {todayRec.checkInTime} WIB ({TUTOR_ATTENDANCE_STATUS_LABELS[todayRec.status]})
                      </div>
                    )}
                  </div>

                  <div className="no-print w-full pt-2 border-t border-slate-100 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadQrPng(t)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDetectedTutor(t);
                        setScanErrorMsg('');
                        setScanSuccessMsg(
                          todayRec
                            ? `Done · ${t.name} sudah absen hari ini (${todayRec.checkInTime} WIB · ${TUTOR_ATTENDANCE_STATUS_LABELS[todayRec.status]}).`
                            : ''
                        );
                        setScanCodeInput(qrValue);
                        setScanModalOpen(true);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                        todayRec
                          ? 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                          : 'text-sky-700 bg-sky-50 border-sky-200 hover:bg-sky-100'
                      }`}
                    >
                      {todayRec ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <QrCode className="w-3.5 h-3.5" />
                      )}
                      <span>{todayRec ? 'Done Hari Ini' : 'Absen Cepat'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
            <div className="text-sm font-semibold text-slate-900">
              Belum ada Kartu QR Tutor yang terhubung
            </div>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Tambahkan data tutor beserta email Google mereka di menu Data Tutor agar Kartu QR muncul otomatis.'
                : 'Klik tombol di bawah untuk mengaktifkan Kartu QR absensi milik Anda secara otomatis.'}
            </p>
            {!isAdmin && (
              <button
                type="button"
                onClick={() => void handleActivateOwnTutorCard()}
                disabled={activatingTutor}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg"
              >
                <QrCode className="w-4 h-4" />
                <span>{activatingTutor ? 'Mengaktifkan...' : 'Aktifkan Kartu QR Saya'}</span>
              </button>
            )}
          </div>
        )
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">
                Hadir {viewMode === 'daily' ? `(${formatDateId(selectedDate)})` : `(${formatMonthId(selectedMonth)})`}
              </div>
              <div className="text-xl font-bold text-emerald-700 tabular-nums mt-1">
                {counts.hadir}
              </div>
            </div>
            <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Terlambat</div>
              <div className="text-xl font-bold text-amber-700 tabular-nums mt-1">
                {counts.terlambat}
              </div>
            </div>
            <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Izin</div>
              <div className="text-xl font-bold text-sky-700 tabular-nums mt-1">
                {counts.izin}
              </div>
            </div>
            <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Sakit</div>
              <div className="text-xl font-bold text-rose-700 tabular-nums mt-1">
                {counts.sakit}
              </div>
            </div>
          </div>

          {/* Filter Row */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            {isAdmin ? (
              <select
                value={tutorFilter}
                onChange={(e) => setTutorFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="all">Semua Tutor</option>
                {tutors.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="text-xs font-medium text-slate-500">
                Menampilkan absensi Anda ({userProfile.displayName})
              </div>
            )}

            {viewMode === 'daily' && (
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                {(['all', 'hadir', 'terlambat', 'izin', 'sakit'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'all' ? 'Semua' : TUTOR_ATTENDANCE_STATUS_LABELS[st]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* VIEW 1: DAILY FRESH SHEET */}
          {viewMode === 'daily' && (
            <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-sky-50/40">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Absen Harian Tutor — {formatDateWithWeekdayId(selectedDate)}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {selectedDate === todayIsoDate()
                      ? 'Lembar absensi tutor hari ini. Setiap hari dimulai baru agar absensi harian jelas dan rapi.'
                      : `Menampilkan lembar absensi tutor khusus tanggal ${formatDateId(selectedDate)}.`}
                  </p>
                </div>
                <span className="text-xs font-semibold text-sky-800 bg-white border border-sky-200 px-3 py-1.5 rounded-lg tabular-nums">
                  Sudah Absen:{' '}
                  {ownTutors.filter((t) => dailyRecordByTutorId.has(t.id)).length} / {ownTutors.length} tutor
                </span>
              </div>

              {dailyRosterRows.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">No</th>
                        <th className="py-3 px-4">Tutor &amp; Bidang</th>
                        <th className="py-3 px-4">Status Tanggal Ini</th>
                        <th className="py-3 px-4">Jam &amp; Metode</th>
                        <th className="py-3 px-4">Catatan Sesi</th>
                        <th className="no-print py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {dailyRosterRows.map(({ tutor: t, record: rec }, idx) => (
                        <tr
                          key={t.id}
                          className={rec ? 'hover:bg-slate-50/70' : 'bg-amber-50/20 hover:bg-amber-50/40'}
                        >
                          <td className="py-3 px-4 text-slate-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{t.name}</div>
                            <div className="text-xs text-slate-500">{t.subject}</div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {rec ? (
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                  rec.status === 'hadir'
                                    ? 'text-emerald-700'
                                    : rec.status === 'sakit'
                                    ? 'text-rose-700'
                                    : rec.status === 'terlambat'
                                    ? 'text-amber-700'
                                    : 'text-sky-700'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Done · {TUTOR_ATTENDANCE_STATUS_LABELS[rec.status]}</span>
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-slate-400">
                                Belum Absen
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            {rec ? (
                              <>
                                <div className="font-mono font-semibold text-slate-800">
                                  {rec.checkInTime} WIB
                                </div>
                                <div className="text-slate-500">
                                  {TUTOR_ATTENDANCE_METHOD_LABELS[rec.method]}
                                </div>
                              </>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {rec?.sessionNote || '-'}
                          </td>
                          <td className="no-print py-3 px-4 text-right whitespace-nowrap">
                            {rec ? (
                              <div className="inline-flex items-center gap-1">
                                {(isAdmin ||
                                  rec.tutorEmail.toLowerCase() === userProfile.email.toLowerCase()) && (
                                  <button
                                    type="button"
                                    onClick={() => openEdit(rec)}
                                    className="p-1.5 text-slate-500 hover:text-sky-700 rounded"
                                    title="Edit absensi tutor"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                )}
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(rec.id)}
                                    disabled={saving}
                                    className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                                    title="Hapus absensi tutor"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {selectedDate === todayIsoDate() && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDetectedTutor(t);
                                      setScanErrorMsg('');
                                      setScanSuccessMsg('');
                                      setScanCodeInput(buildTutorQrValue(t.id));
                                      setScanModalOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-md"
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                    <span>Absen QR</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openManualCreate(t.id, selectedDate)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Manual</span>
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-sm text-slate-500">
                  Belum ada catatan absensi tutor yang sesuai filter pada tanggal {formatDateId(selectedDate)}.
                </div>
              )}
            </div>
          )}

          {/* VIEW 2: PER-DATE DAILY RECAP ACROSS MONTH */}
          {viewMode === 'daily_recap' && (
            <div className="space-y-6">
              <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-sky-50/40">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Matriks Absensi Tutor per Tanggal — {formatMonthId(selectedMonth)}
                    </h2>
                    <p className="text-xs text-slate-600">
                      Keterangan: <span className="font-semibold text-emerald-700">H</span> = Hadir,{' '}
                      <span className="font-semibold text-amber-700">T</span> = Terlambat,{' '}
                      <span className="font-semibold text-sky-700">I</span> = Izin,{' '}
                      <span className="font-semibold text-rose-700">S</span> = Sakit.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-sky-700 tabular-nums">
                    {dateRecapGroups.length} hari aktif · {monthRecords.length} catatan
                  </span>
                </div>

                {monthlyRecap.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                          <th className="py-2.5 px-3 sticky left-0 bg-slate-50 z-10 min-w-[160px] border-r border-slate-200">
                            Nama Tutor
                          </th>
                          {monthDays.map((d) => (
                            <th
                              key={d.date}
                              className="py-2 px-1.5 text-center tabular-nums min-w-[26px] border-r border-slate-100"
                            >
                              <button
                                type="button"
                                onClick={() => jumpToDailyDate(d.date)}
                                title={`Buka absen harian tanggal ${formatDateId(d.date)}`}
                                className="hover:text-sky-700 hover:underline font-semibold"
                              >
                                {d.dayNum}
                              </button>
                            </th>
                          ))}
                          <th className="py-2 px-2 text-center text-emerald-700 bg-slate-50">H</th>
                          <th className="py-2 px-2 text-center text-amber-700 bg-slate-50">T</th>
                          <th className="py-2 px-2 text-center text-sky-700 bg-slate-50">I</th>
                          <th className="py-2 px-2 text-center text-rose-700 bg-slate-50">S</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {monthlyRecap.map((item) => (
                          <tr key={item.tutorId} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3 sticky left-0 bg-white z-10 border-r border-slate-200">
                              <div className="font-semibold text-slate-900 truncate max-w-[160px]">
                                {item.tutorName}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[160px]">
                                {item.subject}
                              </div>
                            </td>
                            {monthDays.map((d) => {
                              const rec = matrixLookup.get(`${item.tutorId}__${d.date}`);
                              return (
                                <td
                                  key={d.date}
                                  title={
                                    rec
                                      ? `${formatDateId(d.date)} · ${rec.checkInTime} WIB · ${TUTOR_ATTENDANCE_STATUS_LABELS[rec.status]}`
                                      : formatDateId(d.date)
                                  }
                                  className="py-2 px-1 text-center tabular-nums border-r border-slate-100 font-bold"
                                >
                                  {rec ? (
                                    <span
                                      className={
                                        rec.status === 'hadir'
                                          ? 'text-emerald-700'
                                          : rec.status === 'sakit'
                                          ? 'text-rose-700'
                                          : rec.status === 'terlambat'
                                          ? 'text-amber-700'
                                          : 'text-sky-700'
                                      }
                                    >
                                      {TUTOR_STATUS_SHORT_CODE[rec.status]}
                                    </span>
                                  ) : (
                                    <span className="text-slate-300 font-normal">·</span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="py-2 px-2 text-center font-bold text-emerald-700 tabular-nums">
                              {item.hadir}
                            </td>
                            <td className="py-2 px-2 text-center font-bold text-amber-700 tabular-nums">
                              {item.terlambat}
                            </td>
                            <td className="py-2 px-2 text-center font-bold text-sky-700 tabular-nums">
                              {item.izin}
                            </td>
                            <td className="py-2 px-2 text-center font-bold text-rose-700 tabular-nums">
                              {item.sakit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada data tutor pada bulan {formatMonthId(selectedMonth)}.
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Rincian Kehadiran Dikelompokkan per Tanggal — {formatMonthId(selectedMonth)}
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {dateRecapGroups.length} tanggal tercatat
                  </span>
                </div>

                {dateRecapGroups.length > 0 ? (
                  dateRecapGroups.map((grp) => (
                    <div
                      key={grp.date}
                      className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden"
                    >
                      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-sm font-bold text-slate-900">
                            {formatDateWithWeekdayId(grp.date)}
                          </span>
                          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                            <span className="font-semibold text-emerald-700">Hadir: {grp.hadir}</span>
                            <span className="text-slate-300">·</span>
                            <span className="font-semibold text-amber-700">
                              Terlambat: {grp.terlambat}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="font-semibold text-sky-700">Izin: {grp.izin}</span>
                            <span className="text-slate-300">·</span>
                            <span className="font-semibold text-rose-700">Sakit: {grp.sakit}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => jumpToDailyDate(grp.date)}
                          className="no-print text-xs font-semibold text-sky-700 hover:text-sky-800 underline"
                        >
                          Kelola Absen Tanggal Ini
                        </button>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                              <th className="py-2 px-4">Tutor</th>
                              <th className="py-2 px-4">Jam Masuk</th>
                              <th className="py-2 px-4">Metode</th>
                              <th className="py-2 px-4">Status</th>
                              <th className="py-2 px-4">Catatan</th>
                              <th className="no-print py-2 px-4 text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {grp.records.map((rec) => (
                              <tr key={rec.id} className="hover:bg-slate-50/70">
                                <td className="py-2.5 px-4">
                                  <div className="font-semibold text-slate-900">{rec.tutorName}</div>
                                  <div className="text-[11px] text-slate-500">{rec.subject}</div>
                                </td>
                                <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                  {rec.checkInTime} WIB
                                </td>
                                <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                                  {TUTOR_ATTENDANCE_METHOD_LABELS[rec.method]}
                                </td>
                                <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                                  <span
                                    className={
                                      rec.status === 'hadir'
                                        ? 'text-emerald-700'
                                        : rec.status === 'sakit'
                                        ? 'text-rose-700'
                                        : rec.status === 'terlambat'
                                        ? 'text-amber-700'
                                        : 'text-sky-700'
                                    }
                                  >
                                    {TUTOR_ATTENDANCE_STATUS_LABELS[rec.status]}
                                  </span>
                                </td>
                                <td className="py-2.5 px-4 text-slate-600">{rec.sessionNote || '-'}</td>
                                <td className="no-print py-2.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    {(isAdmin ||
                                      rec.tutorEmail.toLowerCase() ===
                                        userProfile.email.toLowerCase()) && (
                                      <button
                                        type="button"
                                        onClick={() => openEdit(rec)}
                                        className="p-1 text-slate-500 hover:text-sky-700 rounded"
                                        title="Edit absensi tutor"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {isAdmin && (
                                      <button
                                        type="button"
                                        onClick={() => handleDelete(rec.id)}
                                        disabled={saving}
                                        className="p-1 text-slate-500 hover:text-rose-700 rounded"
                                        title="Hapus absensi tutor"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    Belum ada catatan absensi tutor pada bulan {formatMonthId(selectedMonth)}.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 3: MONTHLY RECAP */}
          {viewMode === 'monthly_recap' && (
            <div className="space-y-6">
              <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-sky-50/40">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Rekap Absensi Tutor — {formatMonthId(selectedMonth)}
                    </h2>
                    <p className="text-xs text-slate-600">
                      Ringkasan kehadiran tutor via Scan QR maupun input manual selama 1 bulan penuh.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-sky-700 tabular-nums">
                    {monthlyRecap.length} tutor · {monthRecords.length} catatan absensi
                  </span>
                </div>

                {monthlyRecap.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">No</th>
                          <th className="py-3 px-4">Tutor &amp; Bidang</th>
                          <th className="py-3 px-4 text-center">Hadir</th>
                          <th className="py-3 px-4 text-center">Terlambat</th>
                          <th className="py-3 px-4 text-center">Izin</th>
                          <th className="py-3 px-4 text-center">Sakit</th>
                          <th className="py-3 px-4 text-center">Scan QR</th>
                          <th className="py-3 px-4 text-center">Total</th>
                          <th className="py-3 px-4 text-right">Kehadiran</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {monthlyRecap.map((item, idx) => (
                          <tr key={item.tutorId} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 text-slate-500 tabular-nums">{idx + 1}</td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">{item.tutorName}</div>
                              <div className="text-xs text-slate-500">{item.subject}</div>
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-emerald-700 tabular-nums">
                              {item.hadir}
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-amber-700 tabular-nums">
                              {item.terlambat}
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-sky-700 tabular-nums">
                              {item.izin}
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-rose-700 tabular-nums">
                              {item.sakit}
                            </td>
                            <td className="py-3 px-4 text-center text-xs font-mono text-slate-600 tabular-nums">
                              {item.qrCount}/{item.total}
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-slate-900 tabular-nums">
                              {item.total}
                            </td>
                            <td className="py-3 px-4 text-right font-bold tabular-nums text-sky-700">
                              {item.total > 0 ? `${item.rate}%` : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada catatan absensi tutor pada bulan {formatMonthId(selectedMonth)}.
                  </div>
                )}
              </div>

              {dateRecapGroups.length > 0 && (
                <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Ringkasan Harian per Tanggal — {formatMonthId(selectedMonth)}
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-2.5 px-4">Tanggal</th>
                          <th className="py-2.5 px-4 text-center">Hadir</th>
                          <th className="py-2.5 px-4 text-center">Terlambat</th>
                          <th className="py-2.5 px-4 text-center">Izin</th>
                          <th className="py-2.5 px-4 text-center">Sakit</th>
                          <th className="py-2.5 px-4 text-center">Total Tutor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {dateRecapGroups.map((grp) => (
                          <tr key={grp.date} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                              {formatDateWithWeekdayId(grp.date)}
                            </td>
                            <td className="py-2.5 px-4 text-center font-semibold text-emerald-700 tabular-nums">
                              {grp.hadir}
                            </td>
                            <td className="py-2.5 px-4 text-center font-semibold text-amber-700 tabular-nums">
                              {grp.terlambat}
                            </td>
                            <td className="py-2.5 px-4 text-center font-semibold text-sky-700 tabular-nums">
                              {grp.izin}
                            </td>
                            <td className="py-2.5 px-4 text-center font-semibold text-rose-700 tabular-nums">
                              {grp.sakit}
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold text-slate-800 tabular-nums">
                              {grp.records.length}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* QR Scanner Modal */}
      {scanModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-sky-600" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Scan Barcode QR Absensi Tutor
                </h2>
              </div>
              <button
                type="button"
                onClick={closeScanner}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Settings before scan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-sky-50/60 border border-sky-100 rounded-xl">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Saat Scan
                </label>
                <select
                  value={scanDefaultStatus}
                  onChange={(e) => setScanDefaultStatus(e.target.value as TutorAttendanceStatus)}
                  className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                >
                  <option value="hadir">Hadir Tepat Waktu</option>
                  <option value="terlambat">Terlambat</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Sesi (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.sessionNote}
                  value={scanSessionNote}
                  onChange={(e) => setScanSessionNote(e.target.value)}
                  placeholder="Contoh: Sesi Siang SD"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSaveOnScan}
                  onChange={(e) => setAutoSaveOnScan(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                />
                <span>Otomatis simpan absensi begitu QR Code tutor terbaca</span>
              </label>
            </div>

            {scanSuccessMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{scanSuccessMsg}</span>
              </div>
            )}

            {scanErrorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                {scanErrorMsg}
              </div>
            )}

            {cameraError && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                {cameraError}
              </div>
            )}

            {/* Camera Reader Viewport */}
            <div className="space-y-3">
              <div
                id={scanRegionId}
                className="w-full min-h-[220px] bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center text-xs text-slate-400"
              >
                {!cameraActive && <span>Kamera belum diaktifkan</span>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Aktifkan Kamera Scan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void stopCamera()}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-amber-100 border border-amber-300 hover:bg-amber-200 rounded-lg"
                  >
                    <span>Hentikan Kamera</span>
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleScanImageFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Gambar QR</span>
                </button>
              </div>
            </div>

            {/* Manual Code Fallback / Quick Verification */}
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Atau Tempel / Ketik Kode Kartu QR Tutor
                </label>
                {!isAdmin && ownTutors.length > 0 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      const own = ownTutors[0];
                      const code = buildTutorQrValue(own.id);
                      setScanCodeInput(code);
                      void handleDecodedValue(code, true);
                    }}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-800 underline"
                  >
                    Pakai Kode QR Saya ({ownTutors[0].name})
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={scanCodeInput}
                  onChange={(e) => setScanCodeInput(e.target.value)}
                  placeholder="BIMBLEEASY-TUTOR:tutor_..."
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
                <button
                  type="button"
                  disabled={saving || !scanCodeInput.trim()}
                  onClick={() => void handleDecodedValue(scanCodeInput, true)}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg whitespace-nowrap"
                >
                  Cek Kode
                </button>
              </div>
            </div>

            {detectedTutor && !scanSuccessMsg && (() => {
              const detectedTodayRec = todayAttendanceByTutorId.get(detectedTutor.id);
              if (detectedTodayRec) {
                return (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="inline-flex items-center gap-1 text-xs text-emerald-800 font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Done · Sudah Absen Hari Ini</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {detectedTutor.name}
                      </div>
                      <div className="text-xs text-emerald-800">
                        Tercatat {detectedTodayRec.checkInTime} WIB (
                        {TUTOR_ATTENDANCE_STATUS_LABELS[detectedTodayRec.status]}). Tidak perlu absen ulang.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void closeScanner();
                        openEdit(detectedTodayRec);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Ubah Catatan Hari Ini</span>
                    </button>
                  </div>
                );
              }
              return (
                <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-emerald-700 font-semibold">Tutor Terdeteksi</div>
                    <div className="text-sm font-bold text-slate-900">{detectedTutor.name}</div>
                    <div className="text-xs text-slate-600">{detectedTutor.subject}</div>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void recordQrAttendance(detectedTutor)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Absensi QR'}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Manual Attendance Modal */}
      {manualModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Absensi Tutor' : 'Catat Absensi Tutor Manual'}
              </h2>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tutor</label>
                <select
                  required
                  disabled={Boolean(editing)}
                  value={form.tutorId}
                  onChange={(e) => setForm({ ...form, tutorId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <option value="">-- Pilih Tutor --</option>
                  {ownTutors.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.subject})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jam Masuk</label>
                  <input
                    type="time"
                    required
                    value={form.checkInTime}
                    onChange={(e) => setForm({ ...form, checkInTime: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as TutorAttendanceStatus })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="hadir">Hadir</option>
                    <option value="terlambat">Terlambat</option>
                    <option value="izin">Izin</option>
                    <option value="sakit">Sakit</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Sesi / Kelas
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.sessionNote}
                  value={form.sessionNote}
                  onChange={(e) => setForm({ ...form, sessionNote: e.target.value })}
                  placeholder="Contoh: Mengajar kelas Pra Calistung & TK"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              {existingManualForDay && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
                  <div className="flex items-start gap-2 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">Done · Sudah Absen Pada Tanggal Ini</div>
                      <p className="text-emerald-800 mt-0.5">
                        {existingManualForDay.tutorName} sudah tercatat absen pukul{' '}
                        {existingManualForDay.checkInTime} WIB (
                        {TUTOR_ATTENDANCE_STATUS_LABELS[existingManualForDay.status]}). Tidak perlu
                        menambah data baru di tanggal yang sama.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => openEdit(existingManualForDay)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-md"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Ubah Absensi Hari Ini</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || Boolean(existingManualForDay)}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Absensi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
