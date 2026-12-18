import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  Download,
  Layers,
  ListChecks,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  BILLING_SCHEME_LABELS,
  buildWhatsappLink,
  currentMonthIso,
  downloadCsvFile,
  formatDateId,
  formatMonthId,
  formatRupiah,
  PAYMENT_METHOD_LABELS,
  SPP_STATUS_LABELS,
  todayIsoDate,
} from '../../lib/utils';
import {
  removeSppRecord,
  saveBatchSppRecords,
  saveSppRecord,
} from '../../services/bimbelService';
import {
  BillingScheme,
  BimbelSettings,
  FIELD_LIMITS,
  PaymentMethod,
  SppRecord,
  SppStatus,
  Student,
  UserAccount,
} from '../../types/bimbel';

interface SppViewProps {
  sppRecords: SppRecord[];
  students: Student[];
  settings: BimbelSettings;
  userProfile: UserAccount;
  autoOpenAdd?: boolean;
  onConsumeAutoOpen?: () => void;
  onRefresh: () => Promise<void>;
}

export function SppView({
  sppRecords,
  students,
  settings,
  userProfile,
  autoOpenAdd,
  onConsumeAutoOpen,
  onRefresh,
}: SppViewProps) {
  const isAdmin = userProfile.role === 'admin';
  const canEdit = isAdmin || userProfile.role === 'tutor';
  const isParent = userProfile.role === 'parent';

  const [viewMode, setViewMode] = useState<'list' | 'recap'>('list');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthIso());
  const [filterByMonthInList, setFilterByMonthInList] = useState(false);
  const [studentFilter, setStudentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SppStatus>('all');
  const [schemeFilter, setSchemeFilter] = useState<'all' | BillingScheme>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editing, setEditing] = useState<SppRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    studentId: '',
    billingScheme: 'per_bulan' as BillingScheme,
    periodLabel: '',
    dueDate: todayIsoDate(),
    amountDue: 250000,
    amountPaid: 0,
    status: 'belum_lunas' as SppStatus,
    paidDate: '',
    paymentMethod: 'belum_bayar' as PaymentMethod,
    notes: '',
  });

  const [batchPeriod, setBatchPeriod] = useState('Bulan Berjalan');
  const [batchDueDate, setBatchDueDate] = useState(todayIsoDate());
  const [batchScheme, setBatchScheme] = useState<'auto' | BillingScheme>('auto');
  const [batchNotes, setBatchNotes] = useState('');
  const [batchSelected, setBatchSelected] = useState<Record<string, boolean>>({});

  const openCreate = () => {
    const firstStu = students[0];
    const today = todayIsoDate();
    setEditing(null);
    setForm({
      studentId: firstStu?.id || '',
      billingScheme: firstStu?.billingScheme || 'per_bulan',
      periodLabel:
        firstStu?.billingScheme === 'per_pertemuan'
          ? 'Pertemuan ke-1'
          : formatMonthId(today.slice(0, 7)),
      dueDate: today,
      amountDue: firstStu?.sppAmount ?? 250000,
      amountPaid: 0,
      status: 'belum_lunas',
      paidDate: '',
      paymentMethod: 'belum_bayar',
      notes: '',
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenAdd && canEdit) {
      openCreate();
      onConsumeAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAdd, canEdit]);

  const existingSppMatch = useMemo(() => {
    if (editing || !form.studentId || !form.dueDate) return null;
    const targetMonth = form.dueDate.slice(0, 7);
    if (form.billingScheme === 'per_bulan') {
      return (
        sppRecords.find(
          (r) =>
            r.studentId === form.studentId &&
            r.billingScheme === 'per_bulan' &&
            r.dueDate.slice(0, 7) === targetMonth
        ) || null
      );
    }
    const cleanPeriodLower = form.periodLabel.trim().toLowerCase();
    if (!cleanPeriodLower) return null;
    return (
      sppRecords.find(
        (r) =>
          r.studentId === form.studentId &&
          r.dueDate.slice(0, 7) === targetMonth &&
          r.periodLabel.trim().toLowerCase() === cleanPeriodLower
      ) || null
    );
  }, [sppRecords, editing, form.studentId, form.billingScheme, form.dueDate, form.periodLabel]);

  const batchTargetMonth = batchDueDate.slice(0, 7);
  const batchPeriodLower = batchPeriod.trim().toLowerCase();
  const batchExistingByStudentId = useMemo(() => {
    const map = new Map<string, SppRecord>();
    for (const stu of students) {
      const scheme = batchScheme === 'auto' ? stu.billingScheme : batchScheme;
      const found =
        scheme === 'per_bulan'
          ? sppRecords.find(
              (r) =>
                r.studentId === stu.id &&
                r.billingScheme === 'per_bulan' &&
                r.dueDate.slice(0, 7) === batchTargetMonth
            )
          : sppRecords.find(
              (r) =>
                r.studentId === stu.id &&
                r.dueDate.slice(0, 7) === batchTargetMonth &&
                r.periodLabel.trim().toLowerCase() === batchPeriodLower
            );
      if (found) map.set(stu.id, found);
    }
    return map;
  }, [students, sppRecords, batchScheme, batchTargetMonth, batchPeriodLower]);

  useEffect(() => {
    if (!batchModalOpen) return;
    setBatchSelected((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const stu of students) {
        if (batchExistingByStudentId.has(stu.id) && next[stu.id]) {
          next[stu.id] = false;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [batchModalOpen, batchExistingByStudentId, students]);

  const openBatchCreate = () => {
    const today = todayIsoDate();
    const targetMonth = today.slice(0, 7);
    const defaultPeriod = formatMonthId(targetMonth);
    const initial: Record<string, boolean> = {};
    for (const stu of students.filter((s) => s.status === 'aktif')) {
      const hasExisting =
        stu.billingScheme === 'per_bulan'
          ? sppRecords.some(
              (r) =>
                r.studentId === stu.id &&
                r.billingScheme === 'per_bulan' &&
                r.dueDate.slice(0, 7) === targetMonth
            )
          : sppRecords.some(
              (r) =>
                r.studentId === stu.id &&
                r.dueDate.slice(0, 7) === targetMonth &&
                r.periodLabel.trim().toLowerCase() === defaultPeriod.toLowerCase()
            );
      initial[stu.id] = !hasExisting;
    }
    setBatchSelected(initial);
    setBatchPeriod(defaultPeriod);
    setBatchDueDate(today);
    setBatchScheme('auto');
    setBatchNotes('');
    setErrorMsg('');
    setBatchModalOpen(true);
  };

  const matchesSelectedMonth = (rec: SppRecord, monthIso: string) => {
    if (!monthIso) return true;
    const monthLabelLower = formatMonthId(monthIso).toLowerCase();
    return (
      rec.dueDate.startsWith(monthIso) ||
      Boolean(rec.paidDate && rec.paidDate.startsWith(monthIso)) ||
      rec.periodLabel.toLowerCase().includes(monthLabelLower)
    );
  };

  const filtered = useMemo(() => {
    return sppRecords.filter((rec) => {
      if (studentFilter !== 'all' && rec.studentId !== studentFilter) return false;
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (schemeFilter !== 'all' && rec.billingScheme !== schemeFilter) return false;
      if ((viewMode === 'recap' || filterByMonthInList) && !matchesSelectedMonth(rec, selectedMonth)) {
        return false;
      }
      return true;
    });
  }, [sppRecords, studentFilter, statusFilter, schemeFilter, viewMode, filterByMonthInList, selectedMonth]);

  const monthRecords = useMemo(() => {
    return sppRecords.filter((rec) => {
      if (studentFilter !== 'all' && rec.studentId !== studentFilter) return false;
      if (schemeFilter !== 'all' && rec.billingScheme !== schemeFilter) return false;
      return matchesSelectedMonth(rec, selectedMonth);
    });
  }, [sppRecords, studentFilter, schemeFilter, selectedMonth]);

  const monthlyRecap = useMemo(() => {
    const map = new Map<
      string,
      {
        studentId: string;
        studentName: string;
        gradeLevel: string;
        programName: string;
        billingScheme: BillingScheme;
        recordsCount: number;
        totalDue: number;
        totalPaid: number;
        remaining: number;
        statusLabel: string;
      }
    >();

    const targetStudents =
      studentFilter === 'all' ? students : students.filter((s) => s.id === studentFilter);

    for (const stu of targetStudents) {
      map.set(stu.id, {
        studentId: stu.id,
        studentName: stu.name,
        gradeLevel: stu.gradeLevel,
        programName: stu.programName,
        billingScheme: stu.billingScheme,
        recordsCount: 0,
        totalDue: 0,
        totalPaid: 0,
        remaining: 0,
        statusLabel: 'Belum Ditagih',
      });
    }

    for (const rec of monthRecords) {
      const existing = map.get(rec.studentId);
      const due = rec.amountDue || 0;
      const paid = rec.amountPaid || 0;
      if (!existing) {
        map.set(rec.studentId, {
          studentId: rec.studentId,
          studentName: rec.studentName,
          gradeLevel: '-',
          programName: rec.programName,
          billingScheme: rec.billingScheme,
          recordsCount: 1,
          totalDue: due,
          totalPaid: paid,
          remaining: Math.max(0, due - paid),
          statusLabel: SPP_STATUS_LABELS[rec.status],
        });
      } else {
        existing.recordsCount += 1;
        existing.totalDue += due;
        existing.totalPaid += paid;
        existing.remaining = Math.max(0, existing.totalDue - existing.totalPaid);
      }
    }

    return Array.from(map.values())
      .map((item) => {
        let statusLabel = item.statusLabel;
        if (item.recordsCount > 0) {
          if (item.remaining === 0 && item.totalDue >= 0) {
            statusLabel = 'Lunas';
          } else if (item.totalPaid > 0) {
            statusLabel = 'Cicilan';
          } else {
            statusLabel = 'Belum Lunas';
          }
        }
        return { ...item, statusLabel };
      })
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  }, [students, monthRecords, studentFilter]);

  const totals = useMemo(() => {
    const source = viewMode === 'recap' ? monthRecords : filtered;
    const due = source.reduce((acc, r) => acc + (r.amountDue || 0), 0);
    const paid = source.reduce((acc, r) => acc + (r.amountPaid || 0), 0);
    return { due, paid, remaining: Math.max(0, due - paid) };
  }, [viewMode, monthRecords, filtered]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const periodText = formatMonthId(selectedMonth);
    const bimbelTitle = settings?.bimbelName || 'Bimble Easy';
    const rows: (string | number)[][] = [
      [`REKAP PEMBUKUAN SPP - ${bimbelTitle.toUpperCase()}`],
      [`Periode: ${periodText}`, `Dicetak oleh: ${userProfile.displayName}`, `Tanggal Unduh: ${formatDateId(todayIsoDate())}`],
      [],
      ['RINGKASAN SPP PER SISWA'],
      [
        'No',
        'Nama Siswa',
        'Jenjang',
        'Program',
        'Skema',
        'Jumlah Tagihan',
        'Total Tagihan (Rp)',
        'Sudah Dibayar (Rp)',
        'Sisa Belum Lunas (Rp)',
        'Status',
      ],
    ];

    monthlyRecap.forEach((row, idx) => {
      rows.push([
        idx + 1,
        row.studentName,
        row.gradeLevel,
        row.programName,
        BILLING_SCHEME_LABELS[row.billingScheme],
        row.recordsCount,
        row.totalDue,
        row.totalPaid,
        row.remaining,
        row.statusLabel,
      ]);
    });

    rows.push([]);
    rows.push([`RINCIAN TRANSAKSI SPP BULAN ${periodText.toUpperCase()}`]);
    rows.push([
      'Siswa',
      'Program',
      'Periode',
      'Skema',
      'Jatuh Tempo',
      'Tagihan (Rp)',
      'Terbayar (Rp)',
      'Status',
      'Metode Bayar',
      'Tanggal Bayar',
      'Catatan',
    ]);

    const exportLogs = viewMode === 'recap' ? monthRecords : filtered;
    exportLogs.forEach((rec) => {
      rows.push([
        rec.studentName,
        rec.programName,
        rec.periodLabel,
        BILLING_SCHEME_LABELS[rec.billingScheme],
        rec.dueDate,
        rec.amountDue,
        rec.amountPaid,
        SPP_STATUS_LABELS[rec.status],
        PAYMENT_METHOD_LABELS[rec.paymentMethod],
        rec.paidDate || '-',
        rec.notes || '-',
      ]);
    });

    downloadCsvFile(`rekap-spp-${selectedMonth}.csv`, rows);
  };

  const openEdit = (rec: SppRecord) => {
    setEditing(rec);
    setForm({
      studentId: rec.studentId,
      billingScheme: rec.billingScheme,
      periodLabel: rec.periodLabel,
      dueDate: rec.dueDate,
      amountDue: rec.amountDue,
      amountPaid: rec.amountPaid,
      status: rec.status,
      paidDate: rec.paidDate,
      paymentMethod: rec.paymentMethod,
      notes: rec.notes,
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleStudentSelect = (studentId: string) => {
    const stu = students.find((s) => s.id === studentId);
    setForm((prev) => ({
      ...prev,
      studentId,
      billingScheme: stu ? stu.billingScheme : prev.billingScheme,
      amountDue: stu ? stu.sppAmount : prev.amountDue,
      periodLabel: stu
        ? stu.billingScheme === 'per_pertemuan'
          ? 'Pertemuan ke-1'
          : formatMonthId((prev.dueDate || todayIsoDate()).slice(0, 7))
        : prev.periodLabel,
    }));
  };

  const handleStatusChange = (status: SppStatus) => {
    setForm((prev) => {
      if (status === 'lunas') {
        return {
          ...prev,
          status,
          amountPaid: prev.amountDue,
          paidDate: prev.paidDate || todayIsoDate(),
          paymentMethod: prev.paymentMethod === 'belum_bayar' ? 'transfer' : prev.paymentMethod,
        };
      }
      if (status === 'belum_lunas') {
        return {
          ...prev,
          status,
          amountPaid: 0,
          paidDate: '',
          paymentMethod: 'belum_bayar',
        };
      }
      return {
        ...prev,
        status,
        paidDate: prev.paidDate || todayIsoDate(),
        paymentMethod: prev.paymentMethod === 'belum_bayar' ? 'transfer' : prev.paymentMethod,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === form.studentId);
    if (!stu) {
      setErrorMsg('Pilih siswa terlebih dahulu.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await saveSppRecord(
        stu,
        {
          billingScheme: form.billingScheme,
          periodLabel: form.periodLabel,
          dueDate: form.dueDate,
          amountDue: form.amountDue,
          amountPaid: form.amountPaid,
          status: form.status,
          paidDate: form.paidDate,
          paymentMethod: form.paymentMethod,
          notes: form.notes,
        },
        userProfile.uid,
        editing
      );
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pembukuan SPP.');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedStudents = students.filter((s) => batchSelected[s.id]);
    if (selectedStudents.length === 0) {
      setErrorMsg('Pilih minimal satu siswa untuk dibuatkan tagihan SPP.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await saveBatchSppRecords(
        selectedStudents,
        {
          periodLabel: batchPeriod,
          dueDate: batchDueDate,
          schemeOverride: batchScheme,
          notes: batchNotes,
        },
        userProfile.uid
      );
      await onRefresh();
      setBatchModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat tagihan massal.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      await removeSppRecord(id);
      await onRefresh();
    } finally {
      setSaving(false);
    }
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
              {viewMode === 'recap'
                ? 'REKAPAN PEMBUKUAN SPP BULANAN'
                : 'LAPORAN PEMBUKUAN & TAGIHAN SPP'}
            </div>
            <div className="text-xs text-slate-600">Periode: {formatMonthId(selectedMonth)}</div>
            <div className="text-xs text-slate-500">Dicetak: {formatDateId(todayIsoDate())}</div>
          </div>
        </div>
      </div>

      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Pembukuan &amp; Rekap Bulanan SPP
          </h1>
          <p className="text-sm text-slate-600">
            Pencatatan tagihan SPP per bulan atau per pertemuan, rincian rekap bulanan, serta cetak/unduh Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-sky-700" />
            <span>Cetak / PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Download Excel</span>
          </button>

          {canEdit && (
            <>
              {students.length > 1 && (
                <button
                  type="button"
                  onClick={openBatchCreate}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-amber-100 border border-amber-300 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Layers className="w-4 h-4 text-amber-800" />
                  <span>Tagihan Massal</span>
                </button>
              )}
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Tagihan SPP</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Switcher + Month Selector */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Daftar Tagihan</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('recap')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'recap'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" />
            <span>Rekap Bulanan (1 Bulan)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="spp-month-picker" className="text-xs font-semibold text-slate-600">
              Bulan:
            </label>
            <input
              id="spp-month-picker"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          {viewMode === 'list' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={filterByMonthInList}
                onChange={(e) => setFilterByMonthInList(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-600"
              />
              <span>Hanya bulan terpilih</span>
            </label>
          )}
        </div>
      </div>

      {/* Ledger Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">
            Total Tagihan {viewMode === 'recap' ? `(${formatMonthId(selectedMonth)})` : ''}
          </div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">
            {formatRupiah(totals.due)}
          </div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Sudah Dibayar</div>
          <div className="text-xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatRupiah(totals.paid)}
          </div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Sisa Belum Lunas</div>
          <div className="text-xl font-bold text-rose-700 tabular-nums mt-1">
            {formatRupiah(totals.remaining)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            <option value="all">Semua Siswa</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={schemeFilter}
            onChange={(e) => setSchemeFilter(e.target.value as 'all' | BillingScheme)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            <option value="all">Semua Skema</option>
            <option value="per_bulan">Per Bulan</option>
            <option value="per_pertemuan">Per Pertemuan</option>
          </select>
        </div>

        {viewMode === 'list' && (
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['all', 'belum_lunas', 'cicilan', 'lunas'] as const).map((st) => (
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
                {st === 'all' ? 'Semua Status' : SPP_STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        )}
      </div>

      {viewMode === 'recap' ? (
        <div className="space-y-6">
          <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-sky-50/40">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Rekap SPP Per Siswa — {formatMonthId(selectedMonth)}
                </h2>
                <p className="text-xs text-slate-600">
                  Memastikan total tagihan, pembayaran masuk, dan sisa tunggakan tiap siswa dalam 1 bulan.
                </p>
              </div>
              <span className="text-xs font-semibold text-sky-700 tabular-nums">
                {monthlyRecap.length} siswa · {monthRecords.length} tagihan
              </span>
            </div>

            {monthlyRecap.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">No</th>
                      <th className="py-3 px-4">Siswa &amp; Program</th>
                      <th className="py-3 px-4">Skema</th>
                      <th className="py-3 px-4 text-center">Jml Tagihan</th>
                      <th className="py-3 px-4 text-right">Total Tagihan</th>
                      <th className="py-3 px-4 text-right">Terbayar</th>
                      <th className="py-3 px-4 text-right">Sisa</th>
                      <th className="py-3 px-4">Status Bulan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthlyRecap.map((item, idx) => (
                      <tr key={item.studentId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{item.studentName}</div>
                          <div className="text-xs text-slate-500">
                            {item.gradeLevel} · {item.programName}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {BILLING_SCHEME_LABELS[item.billingScheme]}
                        </td>
                        <td className="py-3 px-4 text-center tabular-nums text-slate-700">
                          {item.recordsCount}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(item.totalDue)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          {formatRupiah(item.totalPaid)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                          {formatRupiah(item.remaining)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              item.statusLabel === 'Lunas'
                                ? 'text-emerald-700'
                                : item.statusLabel === 'Cicilan'
                                ? 'text-amber-700'
                                : item.statusLabel === 'Belum Ditagih'
                                ? 'text-slate-400'
                                : 'text-rose-700'
                            }`}
                          >
                            {item.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada catatan SPP pada bulan {formatMonthId(selectedMonth)}.
              </div>
            )}
          </div>

          {monthRecords.length > 0 && (
            <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Rincian Transaksi SPP Bulan {formatMonthId(selectedMonth)}
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Siswa</th>
                      <th className="py-2.5 px-4">Periode</th>
                      <th className="py-2.5 px-4">Jatuh Tempo</th>
                      <th className="py-2.5 px-4 text-right">Tagihan</th>
                      <th className="py-2.5 px-4 text-right">Terbayar</th>
                      <th className="py-2.5 px-4">Status &amp; Metode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {monthRecords.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {rec.studentName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">
                          {rec.periodLabel} ({BILLING_SCHEME_LABELS[rec.billingScheme]})
                        </td>
                        <td className="py-2.5 px-4 tabular-nums text-slate-600">
                          {formatDateId(rec.dueDate)}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-slate-900 font-medium">
                          {formatRupiah(rec.amountDue)}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-emerald-700 font-medium">
                          {formatRupiah(rec.amountPaid)}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`font-semibold ${
                              rec.status === 'lunas'
                                ? 'text-emerald-700'
                                : rec.status === 'cicilan'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {SPP_STATUS_LABELS[rec.status]}
                          </span>
                          {rec.paidDate && (
                            <span className="text-slate-500">
                              {' '}
                              · {PAYMENT_METHOD_LABELS[rec.paymentMethod]} ({formatDateId(rec.paidDate)})
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : filtered.length > 0 ? (
        <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Siswa &amp; Program</th>
                  <th className="py-3 px-4">Periode &amp; Skema</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4 text-right">Tagihan</th>
                  <th className="py-3 px-4 text-right">Terbayar</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="no-print py-3 px-4 text-right">Aksi / WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((rec) => {
                  const stu = students.find((s) => s.id === rec.studentId);
                  const waConfirmParent = buildWhatsappLink(
                    settings.adminWhatsapp,
                    `Halo Admin ${settings.bimbelName}, saya ${userProfile.displayName} ingin konfirmasi pembayaran SPP ${rec.studentName} (${rec.periodLabel}) sebesar ${formatRupiah(rec.amountDue)}.`
                  );
                  const waRemindOrtu = stu?.parentWhatsapp
                    ? buildWhatsappLink(
                        stu.parentWhatsapp,
                        `Halo ${stu.parentName || 'Bapak/Ibu'}, menginfokan tagihan SPP ${rec.studentName} untuk periode ${rec.periodLabel} sebesar ${formatRupiah(rec.amountDue)} (${SPP_STATUS_LABELS[rec.status]}).`
                      )
                    : '';

                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{rec.studentName}</div>
                        <div className="text-xs text-slate-500">{rec.programName}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-900 font-medium">{rec.periodLabel}</div>
                        <div className="text-xs text-slate-500">
                          {BILLING_SCHEME_LABELS[rec.billingScheme]}
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums whitespace-nowrap text-slate-700">
                        {formatDateId(rec.dueDate)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(rec.amountDue)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                        <div className="font-medium text-emerald-700">
                          {formatRupiah(rec.amountPaid)}
                        </div>
                        {rec.paidDate && (
                          <div className="text-[11px] text-slate-500">
                            {PAYMENT_METHOD_LABELS[rec.paymentMethod]} · {formatDateId(rec.paidDate)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {rec.status === 'lunas' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Done · Lunas</span>
                          </span>
                        ) : (
                          <span
                            className={`text-xs font-semibold ${
                              rec.status === 'cicilan' ? 'text-amber-700' : 'text-rose-700'
                            }`}
                          >
                            {SPP_STATUS_LABELS[rec.status]}
                          </span>
                        )}
                      </td>
                      <td className="no-print py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isParent && rec.status !== 'lunas' && waConfirmParent && (
                            <a
                              href={waConfirmParent}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Konfirmasi WA</span>
                            </a>
                          )}
                          {canEdit && rec.status !== 'lunas' && (
                            <button
                              type="button"
                              onClick={() => openEdit(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-md"
                              title="Input pembayaran / cicilan atau lunasi tagihan ini"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>Bayar / Lunasi</span>
                            </button>
                          )}
                          {canEdit && waRemindOrtu && (
                            <a
                              href={waRemindOrtu}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                              title="Kirim info SPP ke WA Orang Tua"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Info WA</span>
                            </a>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(rec)}
                              className="p-1.5 text-slate-500 hover:text-sky-700 rounded"
                              title="Edit / koreksi catatan SPP"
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
                              title="Hapus catatan SPP"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-900">Belum ada catatan pembukuan SPP</div>
          <p className="text-xs text-slate-500">
            Tagihan SPP per bulan atau per pertemuan akan tampil di sini.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Tagihan SPP Pertama</span>
            </button>
          )}
        </div>
      )}

      {/* Single SPP Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Update Pembayaran SPP' : 'Catat Tagihan SPP'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Siswa</label>
                <select
                  required
                  disabled={Boolean(editing)}
                  value={form.studentId}
                  onChange={(e) => handleStudentSelect(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <option value="">-- Pilih Siswa --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.gradeLevel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Skema SPP
                  </label>
                  <select
                    value={form.billingScheme}
                    onChange={(e) =>
                      setForm({ ...form, billingScheme: e.target.value as BillingScheme })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="per_bulan">Per Bulan</option>
                    <option value="per_pertemuan">Per Pertemuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Keterangan Periode
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.periodLabel}
                    value={form.periodLabel}
                    onChange={(e) => setForm({ ...form, periodLabel: e.target.value })}
                    placeholder="Contoh: Desember 2026 / Pertemuan ke-3"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nominal Tagihan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.amountDue}
                    onChange={(e) => setForm({ ...form, amountDue: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    required
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Pembayaran
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => handleStatusChange(e.target.value as SppStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="belum_lunas">Belum Lunas</option>
                    <option value="cicilan">Cicilan</option>
                    <option value="lunas">Lunas</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nominal Terbayar (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.amountPaid}
                    onChange={(e) => setForm({ ...form, amountPaid: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              {form.status !== 'belum_lunas' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Metode Pembayaran
                    </label>
                    <select
                      value={form.paymentMethod}
                      onChange={(e) =>
                        setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                    >
                      <option value="transfer">Transfer Bank</option>
                      <option value="tunai">Tunai</option>
                      <option value="qris">QRIS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Bayar
                    </label>
                    <input
                      type="date"
                      value={form.paidDate}
                      onChange={(e) => setForm({ ...form, paidDate: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.sppNotes}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              {editing && form.status !== 'lunas' && (
                <div className="flex items-center justify-between gap-3 p-3 bg-sky-50 border border-sky-200 rounded-lg">
                  <div className="text-xs text-sky-900">
                    Ingin langsung melunasi tagihan sebesar{' '}
                    <span className="font-bold">{formatRupiah(form.amountDue)}</span>?
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStatusChange('lunas')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tandai Lunas (Done)</span>
                  </button>
                </div>
              )}

              {existingSppMatch && (
                <div
                  className={`p-3.5 border rounded-lg space-y-2 ${
                    existingSppMatch.status === 'lunas'
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div
                    className={`flex items-start gap-2 text-xs ${
                      existingSppMatch.status === 'lunas' ? 'text-emerald-900' : 'text-amber-900'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        existingSppMatch.status === 'lunas' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    />
                    <div>
                      <div className="font-bold">
                        {existingSppMatch.status === 'lunas'
                          ? 'Done · SPP Bulan / Periode Ini Sudah Lunas'
                          : `Tagihan Sudah Ada (${SPP_STATUS_LABELS[existingSppMatch.status]})`}
                      </div>
                      <p className="mt-0.5">
                        {existingSppMatch.status === 'lunas'
                          ? `${existingSppMatch.studentName} sudah melunasi "${existingSppMatch.periodLabel}" (${formatRupiah(existingSppMatch.amountPaid)}). Data dikunci agar tidak tercatat ganda.`
                          : `Tagihan "${existingSppMatch.periodLabel}" sebesar ${formatRupiah(existingSppMatch.amountDue)} (terbayar ${formatRupiah(existingSppMatch.amountPaid)}) sudah ada. Lanjutkan pembayaran/cicilan pada tagihan yang sudah ada agar data tidak ganda.`}
                      </p>
                    </div>
                  </div>
                  {existingSppMatch.status !== 'lunas' && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => openEdit(existingSppMatch)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Bayar / Lunasi Tagihan Ini</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || Boolean(existingSppMatch)}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : editing ? 'Simpan Pembayaran' : 'Simpan Tagihan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch SPP Generator Modal */}
      {batchModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Buat Tagihan SPP Massal
              </h2>
              <button
                type="button"
                onClick={() => setBatchModalOpen(false)}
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

            <form onSubmit={handleBatchSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Periode Tagihan
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.periodLabel}
                    value={batchPeriod}
                    onChange={(e) => setBatchPeriod(e.target.value)}
                    placeholder="Desember 2026"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    required
                    value={batchDueDate}
                    onChange={(e) => setBatchDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Skema</label>
                  <select
                    value={batchScheme}
                    onChange={(e) => setBatchScheme(e.target.value as 'auto' | BillingScheme)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="auto">Sesuai Siswa</option>
                    <option value="per_bulan">Per Bulan</option>
                    <option value="per_pertemuan">Per Pertemuan</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span>
                  Siswa yang sudah Lunas atau sudah memiliki tagihan pada bulan {formatMonthId(batchTargetMonth)} otomatis terkunci.
                </span>
                <span className="font-semibold text-sky-700 tabular-nums">
                  {
                    students.filter(
                      (s) => batchSelected[s.id] && !batchExistingByStudentId.has(s.id)
                    ).length
                  }{' '}
                  siap dibuat
                </span>
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {students.map((stu) => {
                  const existingRec = batchExistingByStudentId.get(stu.id);
                  const isLocked = Boolean(existingRec);
                  return (
                    <label
                      key={stu.id}
                      className={`p-3 flex items-center justify-between gap-3 ${
                        isLocked ? 'bg-slate-50/80 cursor-not-allowed opacity-85' : 'cursor-pointer hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          disabled={isLocked}
                          checked={!isLocked && Boolean(batchSelected[stu.id])}
                          onChange={(e) =>
                            setBatchSelected({ ...batchSelected, [stu.id]: e.target.checked })
                          }
                          className="rounded border-slate-300 text-sky-600 focus:ring-sky-600 disabled:opacity-50"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {stu.name}
                            </span>
                            {existingRec && (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border ${
                                  existingRec.status === 'lunas'
                                    ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                                    : 'text-amber-800 bg-amber-50 border-amber-200'
                                }`}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>
                                  {existingRec.status === 'lunas'
                                    ? 'Done · Lunas'
                                    : `Sudah Ditagih (${SPP_STATUS_LABELS[existingRec.status]})`}
                                </span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {stu.gradeLevel} · {BILLING_SCHEME_LABELS[stu.billingScheme]}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatRupiah(stu.sppAmount)}
                      </div>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.sppNotes}
                  value={batchNotes}
                  onChange={(e) => setBatchNotes(e.target.value)}
                  placeholder="Contoh: Tagihan SPP reguler bulan ini"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    students.filter(
                      (s) => batchSelected[s.id] && !batchExistingByStudentId.has(s.id)
                    ).length === 0
                  }
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Membuat...' : 'Buat Tagihan Terpilih'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
