import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  Download,
  LayoutGrid,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import {
  currentMonthIso,
  downloadCsvFile,
  formatDateId,
  formatMonthId,
  todayIsoDate,
} from '../../lib/utils';
import { removeProgressReport, saveProgressReport } from '../../services/bimbelService';
import {
  BimbelSettings,
  FIELD_LIMITS,
  ProgressReport,
  Student,
  UserAccount,
} from '../../types/bimbel';

interface ProgressReportsViewProps {
  reports: ProgressReport[];
  students: Student[];
  settings?: BimbelSettings;
  userProfile: UserAccount;
  autoOpenAdd?: boolean;
  onConsumeAutoOpen?: () => void;
  onRefresh: () => Promise<void>;
}

export function ProgressReportsView({
  reports,
  students,
  settings,
  userProfile,
  autoOpenAdd,
  onConsumeAutoOpen,
  onRefresh,
}: ProgressReportsViewProps) {
  const canEdit = userProfile.role === 'admin' || userProfile.role === 'tutor';
  const [viewMode, setViewMode] = useState<'cards' | 'recap'>('cards');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthIso());
  const [filterByMonthInCards, setFilterByMonthInCards] = useState(false);
  const [studentFilter, setStudentFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProgressReport | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    studentId: '',
    periodLabel: '',
    date: todayIsoDate(),
    comprehensionRating: 4,
    participationRating: 4,
    disciplineRating: 4,
    summary: '',
    recommendation: '',
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      studentId: students[0]?.id || '',
      periodLabel: formatMonthId(selectedMonth || currentMonthIso()),
      date: todayIsoDate(),
      comprehensionRating: 4,
      participationRating: 4,
      disciplineRating: 4,
      summary: '',
      recommendation: '',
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

  const existingReportDup = useMemo(() => {
    if (editing || !form.studentId || !form.date) return null;
    const periodLower = form.periodLabel.trim().toLowerCase();
    const targetMonth = form.date.slice(0, 7);
    if (!periodLower || !targetMonth) return null;
    return (
      reports.find(
        (r) =>
          r.studentId === form.studentId &&
          r.date.slice(0, 7) === targetMonth &&
          r.periodLabel.trim().toLowerCase() === periodLower
      ) || null
    );
  }, [reports, editing, form.studentId, form.date, form.periodLabel]);

  const matchesSelectedMonth = (rep: ProgressReport, monthIso: string) => {
    if (!monthIso) return true;
    const monthLabelLower = formatMonthId(monthIso).toLowerCase();
    return (
      rep.date.startsWith(monthIso) ||
      rep.periodLabel.toLowerCase().includes(monthLabelLower)
    );
  };

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (studentFilter !== 'all' && r.studentId !== studentFilter) return false;
      if ((viewMode === 'recap' || filterByMonthInCards) && !matchesSelectedMonth(r, selectedMonth)) {
        return false;
      }
      return true;
    });
  }, [reports, studentFilter, viewMode, filterByMonthInCards, selectedMonth]);

  const monthRecords = useMemo(() => {
    return reports.filter((r) => {
      if (studentFilter !== 'all' && r.studentId !== studentFilter) return false;
      return matchesSelectedMonth(r, selectedMonth);
    });
  }, [reports, studentFilter, selectedMonth]);

  const monthlyRecap = useMemo(() => {
    const map = new Map<
      string,
      {
        studentId: string;
        studentName: string;
        gradeLevel: string;
        programName: string;
        count: number;
        sumComp: number;
        sumPart: number;
        sumDisc: number;
        latestSummary: string;
        latestRecommendation: string;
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
        count: 0,
        sumComp: 0,
        sumPart: 0,
        sumDisc: 0,
        latestSummary: '',
        latestRecommendation: '',
      });
    }

    for (const rep of monthRecords) {
      const existing = map.get(rep.studentId);
      if (!existing) {
        map.set(rep.studentId, {
          studentId: rep.studentId,
          studentName: rep.studentName,
          gradeLevel: '-',
          programName: rep.programName,
          count: 1,
          sumComp: rep.comprehensionRating,
          sumPart: rep.participationRating,
          sumDisc: rep.disciplineRating,
          latestSummary: rep.summary,
          latestRecommendation: rep.recommendation,
        });
      } else {
        existing.count += 1;
        existing.sumComp += rep.comprehensionRating;
        existing.sumPart += rep.participationRating;
        existing.sumDisc += rep.disciplineRating;
        if (!existing.latestSummary) {
          existing.latestSummary = rep.summary;
          existing.latestRecommendation = rep.recommendation;
        }
      }
    }

    return Array.from(map.values())
      .map((item) => {
        const c = item.count;
        const avgComp = c > 0 ? Number((item.sumComp / c).toFixed(1)) : 0;
        const avgPart = c > 0 ? Number((item.sumPart / c).toFixed(1)) : 0;
        const avgDisc = c > 0 ? Number((item.sumDisc / c).toFixed(1)) : 0;
        const avgOverall = c > 0 ? Number(((avgComp + avgPart + avgDisc) / 3).toFixed(1)) : 0;
        return {
          studentId: item.studentId,
          studentName: item.studentName,
          gradeLevel: item.gradeLevel,
          programName: item.programName,
          count: c,
          avgComp,
          avgPart,
          avgDisc,
          avgOverall,
          latestSummary: item.latestSummary || '-',
          latestRecommendation: item.latestRecommendation || '-',
        };
      })
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  }, [students, monthRecords, studentFilter]);

  const kpiStats = useMemo(() => {
    const source = viewMode === 'recap' ? monthRecords : filtered;
    if (source.length === 0) {
      return { total: 0, avgComp: '0.0', avgPart: '0.0', avgDisc: '0.0' };
    }
    const c = source.length;
    const sumComp = source.reduce((acc, r) => acc + r.comprehensionRating, 0);
    const sumPart = source.reduce((acc, r) => acc + r.participationRating, 0);
    const sumDisc = source.reduce((acc, r) => acc + r.disciplineRating, 0);
    return {
      total: c,
      avgComp: (sumComp / c).toFixed(1),
      avgPart: (sumPart / c).toFixed(1),
      avgDisc: (sumDisc / c).toFixed(1),
    };
  }, [viewMode, monthRecords, filtered]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const periodText = formatMonthId(selectedMonth);
    const bimbelTitle = settings?.bimbelName || 'Bimble Easy';
    const rows: (string | number)[][] = [
      [`REKAP PERKEMBANGAN SISWA - ${bimbelTitle.toUpperCase()}`],
      [
        `Periode: ${periodText}`,
        `Dicetak oleh: ${userProfile.displayName}`,
        `Tanggal Unduh: ${formatDateId(todayIsoDate())}`,
      ],
      [],
      ['RINGKASAN SKOR PERKEMBANGAN BULANAN PER SISWA (SKALA 1-5)'],
      [
        'No',
        'Nama Siswa',
        'Jenjang',
        'Program',
        'Jumlah Laporan',
        'Pemahaman (/5)',
        'Keaktifan (/5)',
        'Kedisiplinan (/5)',
        'Rata-rata Umum (/5)',
        'Catatan Utama',
      ],
    ];

    monthlyRecap.forEach((row, idx) => {
      rows.push([
        idx + 1,
        row.studentName,
        row.gradeLevel,
        row.programName,
        row.count,
        row.count > 0 ? row.avgComp : '-',
        row.count > 0 ? row.avgPart : '-',
        row.count > 0 ? row.avgDisc : '-',
        row.count > 0 ? row.avgOverall : '-',
        row.latestSummary,
      ]);
    });

    rows.push([]);
    rows.push([`RINCIAN LAPORAN PERKEMBANGAN BULAN ${periodText.toUpperCase()}`]);
    rows.push([
      'Tanggal',
      'Periode',
      'Siswa',
      'Program',
      'Tutor',
      'Pemahaman',
      'Keaktifan',
      'Kedisiplinan',
      'Ringkasan Perkembangan',
      'Saran Belajar',
    ]);

    const exportLogs = viewMode === 'recap' ? monthRecords : filtered;
    exportLogs.forEach((rep) => {
      rows.push([
        rep.date,
        rep.periodLabel,
        rep.studentName,
        rep.programName,
        rep.tutorName,
        rep.comprehensionRating,
        rep.participationRating,
        rep.disciplineRating,
        rep.summary,
        rep.recommendation || '-',
      ]);
    });

    downloadCsvFile(`rekap-perkembangan-siswa-${selectedMonth}.csv`, rows);
  };

  const openEdit = (rep: ProgressReport) => {
    setEditing(rep);
    setForm({
      studentId: rep.studentId,
      periodLabel: rep.periodLabel,
      date: rep.date,
      comprehensionRating: rep.comprehensionRating,
      participationRating: rep.participationRating,
      disciplineRating: rep.disciplineRating,
      summary: rep.summary,
      recommendation: rep.recommendation,
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === form.studentId);
    if (!stu) {
      setErrorMsg('Pilih siswa terlebih dahulu.');
      return;
    }
    if (form.summary.trim().length < 3) {
      setErrorMsg('Ringkasan perkembangan minimal 3 karakter.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await saveProgressReport(
        stu,
        {
          periodLabel: form.periodLabel,
          date: form.date,
          comprehensionRating: form.comprehensionRating,
          participationRating: form.participationRating,
          disciplineRating: form.disciplineRating,
          summary: form.summary,
          recommendation: form.recommendation,
        },
        userProfile.uid,
        editing
      );
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan laporan perkembangan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      await removeProgressReport(id);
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
                ? 'REKAP PERKEMBANGAN SISWA BULANAN'
                : 'LAPORAN PERKEMBANGAN BELAJAR SISWA'}
            </div>
            <div className="text-xs text-slate-600">Periode: {formatMonthId(selectedMonth)}</div>
            <div className="text-xs text-slate-500">Dicetak: {formatDateId(todayIsoDate())}</div>
          </div>
        </div>
      </div>

      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Laporan &amp; Rekap Perkembangan Siswa
          </h1>
          <p className="text-sm text-slate-600">
            Evaluasi pemahaman materi, keaktifan belajar, kedisiplinan, serta rincian perkembangan per bulan.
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
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Laporan</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Switch & Month Filter */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              viewMode === 'cards'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Kartu Catatan</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('recap')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              viewMode === 'recap'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" />
            <span>Rekap Bulanan (1 Bulan)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs font-semibold text-slate-600">Bulan:</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-2.5 py-1.5 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
          />

          {viewMode === 'cards' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filterByMonthInCards}
                onChange={(e) => setFilterByMonthInCards(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Hanya bulan terpilih</span>
            </label>
          )}
        </div>
      </div>

      {/* Filter Siswa */}
      <div className="no-print">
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
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">
            Total Catatan {viewMode === 'recap' ? `(${formatMonthId(selectedMonth)})` : ''}
          </div>
          <div className="text-lg font-bold text-slate-900 tabular-nums mt-1">
            {kpiStats.total} laporan
          </div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rata-rata Pemahaman</div>
          <div className="text-lg font-bold text-sky-700 tabular-nums mt-1">
            {kpiStats.total > 0 ? `${kpiStats.avgComp} / 5` : '-'}
          </div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rata-rata Keaktifan</div>
          <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
            {kpiStats.total > 0 ? `${kpiStats.avgPart} / 5` : '-'}
          </div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rata-rata Kedisiplinan</div>
          <div className="text-lg font-bold text-amber-700 tabular-nums mt-1">
            {kpiStats.total > 0 ? `${kpiStats.avgDisc} / 5` : '-'}
          </div>
        </div>
      </div>

      {viewMode === 'recap' ? (
        <div className="space-y-6">
          <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Ringkasan Perkembangan Bulanan — {formatMonthId(selectedMonth)}
                </h2>
                <p className="text-xs text-slate-500">
                  Skor rata-rata pemahaman, keaktifan, kedisiplinan (skala 1–5), dan catatan perkembangan per siswa.
                </p>
              </div>
              <span className="text-xs font-semibold text-sky-700">
                {monthlyRecap.length} siswa · {monthRecords.length} laporan
              </span>
            </div>

            {monthlyRecap.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4 w-10">No</th>
                      <th className="py-2.5 px-4">Nama Siswa</th>
                      <th className="py-2.5 px-4">Program</th>
                      <th className="py-2.5 px-4 text-center">Laporan</th>
                      <th className="py-2.5 px-4 text-center">Pemahaman</th>
                      <th className="py-2.5 px-4 text-center">Keaktifan</th>
                      <th className="py-2.5 px-4 text-center">Disiplin</th>
                      <th className="py-2.5 px-4 text-center">Rata-rata</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthlyRecap.map((row, idx) => (
                      <tr key={row.studentId} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 tabular-nums text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">{row.studentName}</div>
                          <div className="text-xs text-slate-500">{row.gradeLevel}</div>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">{row.programName}</td>
                        <td className="py-2.5 px-4 text-center tabular-nums text-slate-700">
                          {row.count}
                        </td>
                        <td className="py-2.5 px-4 text-center tabular-nums text-slate-700">
                          {row.count > 0 ? `${row.avgComp} / 5` : '-'}
                        </td>
                        <td className="py-2.5 px-4 text-center tabular-nums text-slate-700">
                          {row.count > 0 ? `${row.avgPart} / 5` : '-'}
                        </td>
                        <td className="py-2.5 px-4 text-center tabular-nums text-slate-700">
                          {row.count > 0 ? `${row.avgDisc} / 5` : '-'}
                        </td>
                        <td className="py-2.5 px-4 text-center tabular-nums">
                          {row.count > 0 ? (
                            <span
                              className={`font-bold ${
                                row.avgOverall >= 4
                                  ? 'text-emerald-700'
                                  : row.avgOverall >= 3
                                  ? 'text-sky-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {row.avgOverall} / 5
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada data siswa untuk direkap pada bulan ini.
              </div>
            )}
          </div>

          <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Rincian Catatan &amp; Saran Belajar Bulan {formatMonthId(selectedMonth)}
              </h3>
            </div>
            {monthRecords.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Tanggal &amp; Periode</th>
                      <th className="py-2.5 px-4">Siswa</th>
                      <th className="py-2.5 px-4">Skor (P/K/D)</th>
                      <th className="py-2.5 px-4">Ringkasan Perkembangan</th>
                      <th className="py-2.5 px-4">Saran Belajar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthRecords.map((rep) => (
                      <tr key={rep.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="text-xs font-semibold text-sky-700">{rep.periodLabel}</div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {formatDateId(rep.date)}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">{rep.studentName}</div>
                          <div className="text-xs text-slate-500">
                            {rep.programName} · {rep.tutorName}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap tabular-nums text-xs font-semibold text-slate-700">
                          {rep.comprehensionRating} / {rep.participationRating} /{' '}
                          {rep.disciplineRating}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700 max-w-xs">
                          {rep.summary}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs">
                          {rep.recommendation || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500">
                Belum ada laporan perkembangan siswa untuk bulan {formatMonthId(selectedMonth)}.
              </div>
            )}
          </div>
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((rep) => (
            <div
              key={rep.id}
              className="print-card bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">
                    <span className="font-semibold text-sky-700">{rep.periodLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">{formatDateId(rep.date)}</span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 mt-0.5">{rep.studentName}</h2>
                  <div className="text-xs text-slate-500">
                    {rep.programName} · Tutor: {rep.tutorName}
                  </div>
                </div>

                {canEdit && (
                  <div className="no-print inline-flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(rep)}
                      className="p-1.5 text-slate-500 hover:text-sky-700 rounded"
                      title="Edit laporan"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rep.id)}
                      disabled={saving}
                      className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                      title="Hapus laporan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-100 text-center">
                <div>
                  <div className="text-[11px] text-slate-500">Pemahaman</div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums">
                    {rep.comprehensionRating} / 5
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Keaktifan</div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums">
                    {rep.participationRating} / 5
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Kedisiplinan</div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums">
                    {rep.disciplineRating} / 5
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div>
                  <div className="text-xs font-semibold text-slate-700">Ringkasan Perkembangan</div>
                  <p className="text-slate-700 leading-relaxed mt-0.5">{rep.summary}</p>
                </div>
                {rep.recommendation && (
                  <div>
                    <div className="text-xs font-semibold text-sky-700">Saran Belajar</div>
                    <p className="text-slate-600 leading-relaxed mt-0.5">{rep.recommendation}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-900">
            Belum ada laporan perkembangan siswa
          </div>
          <p className="text-xs text-slate-500">
            Laporan perkembangan membantu orang tua memahami kemajuan belajar anak di luar angka ujian.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="no-print inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Laporan Pertama</span>
            </button>
          )}
        </div>
      )}

      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Laporan Perkembangan' : 'Buat Laporan Perkembangan'}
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
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Periode</label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.periodLabel}
                    value={form.periodLabel}
                    onChange={(e) => setForm({ ...form, periodLabel: e.target.value })}
                    placeholder="Contoh: Desember 2026"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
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
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pemahaman (1-5)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    required
                    value={form.comprehensionRating}
                    onChange={(e) =>
                      setForm({ ...form, comprehensionRating: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Keaktifan (1-5)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    required
                    value={form.participationRating}
                    onChange={(e) =>
                      setForm({ ...form, participationRating: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Disiplin (1-5)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    required
                    value={form.disciplineRating}
                    onChange={(e) =>
                      setForm({ ...form, disciplineRating: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ringkasan Perkembangan Belajar
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={FIELD_LIMITS.summary}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Saran &amp; Tindak Lanjut untuk Orang Tua
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.recommendation}
                  value={form.recommendation}
                  onChange={(e) => setForm({ ...form, recommendation: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              {existingReportDup && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
                  <div className="flex items-start gap-2 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">Done · Laporan Periode Ini Sudah Dibuat</div>
                      <p className="text-emerald-800 mt-0.5">
                        Laporan perkembangan {existingReportDup.studentName} untuk periode "
                        {existingReportDup.periodLabel}" sudah tercatat. Gunakan tombol Edit jika
                        ingin memperbarui isi laporan agar data tidak ganda.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => openEdit(existingReportDup)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-md"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Ubah Laporan Ini</span>
                    </button>
                  </div>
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
                  disabled={saving || Boolean(existingReportDup)}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Laporan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
