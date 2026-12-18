import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  Download,
  ListChecks,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import {
  ASSESSMENT_TYPE_LABELS,
  currentMonthIso,
  downloadCsvFile,
  formatDateId,
  formatMonthId,
  todayIsoDate,
} from '../../lib/utils';
import { removeAssessment, saveAssessment } from '../../services/bimbelService';
import {
  AssessmentRecord,
  AssessmentType,
  BimbelSettings,
  FIELD_LIMITS,
  Student,
  UserAccount,
} from '../../types/bimbel';

interface AssessmentsViewProps {
  assessments: AssessmentRecord[];
  students: Student[];
  settings?: BimbelSettings;
  userProfile: UserAccount;
  autoOpenAdd?: boolean;
  onConsumeAutoOpen?: () => void;
  onRefresh: () => Promise<void>;
}

export function AssessmentsView({
  assessments,
  students,
  settings,
  userProfile,
  autoOpenAdd,
  onConsumeAutoOpen,
  onRefresh,
}: AssessmentsViewProps) {
  const canEdit = userProfile.role === 'admin' || userProfile.role === 'tutor';
  const [viewMode, setViewMode] = useState<'log' | 'recap'>('log');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthIso());
  const [filterByMonthInLog, setFilterByMonthInLog] = useState(false);
  const [studentFilter, setStudentFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AssessmentRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    studentId: '',
    subject: '',
    assessmentType: 'kuis' as AssessmentType,
    title: '',
    score: 85,
    maxScore: 100,
    date: todayIsoDate(),
    feedback: '',
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      studentId: students[0]?.id || '',
      subject: '',
      assessmentType: 'kuis',
      title: '',
      score: 85,
      maxScore: 100,
      date: todayIsoDate(),
      feedback: '',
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

  const existingAssessmentDup = useMemo(() => {
    if (editing || !form.studentId || !form.date) return null;
    const subjLower = form.subject.trim().toLowerCase();
    const titleLower = form.title.trim().toLowerCase();
    if (!subjLower || !titleLower) return null;
    return (
      assessments.find(
        (a) =>
          a.studentId === form.studentId &&
          a.date === form.date &&
          a.subject.trim().toLowerCase() === subjLower &&
          a.title.trim().toLowerCase() === titleLower
      ) || null
    );
  }, [assessments, editing, form.studentId, form.date, form.subject, form.title]);

  const subjectsList = useMemo(() => {
    const unique = new Set<string>();
    for (const item of assessments) {
      if (item.subject.trim()) unique.add(item.subject.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [assessments]);

  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      if (studentFilter !== 'all' && a.studentId !== studentFilter) return false;
      if (subjectFilter !== 'all' && a.subject.trim() !== subjectFilter) return false;
      if ((viewMode === 'recap' || filterByMonthInLog) && selectedMonth) {
        if (!a.date.startsWith(selectedMonth)) return false;
      }
      return true;
    });
  }, [assessments, studentFilter, subjectFilter, viewMode, filterByMonthInLog, selectedMonth]);

  const monthRecords = useMemo(() => {
    return assessments.filter((a) => {
      if (studentFilter !== 'all' && a.studentId !== studentFilter) return false;
      if (subjectFilter !== 'all' && a.subject.trim() !== subjectFilter) return false;
      if (selectedMonth && !a.date.startsWith(selectedMonth)) return false;
      return true;
    });
  }, [assessments, studentFilter, subjectFilter, selectedMonth]);

  const monthlyRecap = useMemo(() => {
    const map = new Map<
      string,
      {
        studentId: string;
        studentName: string;
        gradeLevel: string;
        programName: string;
        count: number;
        totalPct: number;
        highestPct: number;
        lowestPct: number;
        subjects: Set<string>;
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
        totalPct: 0,
        highestPct: 0,
        lowestPct: 100,
        subjects: new Set(),
      });
    }

    for (const rec of monthRecords) {
      const pct = Math.round((rec.score / Math.max(1, rec.maxScore)) * 100);
      const existing = map.get(rec.studentId);
      if (!existing) {
        map.set(rec.studentId, {
          studentId: rec.studentId,
          studentName: rec.studentName,
          gradeLevel: '-',
          programName: rec.programName,
          count: 1,
          totalPct: pct,
          highestPct: pct,
          lowestPct: pct,
          subjects: new Set(rec.subject ? [rec.subject] : []),
        });
      } else {
        existing.count += 1;
        existing.totalPct += pct;
        existing.highestPct = Math.max(existing.highestPct, pct);
        existing.lowestPct = Math.min(existing.lowestPct, pct);
        if (rec.subject) existing.subjects.add(rec.subject);
      }
    }

    return Array.from(map.values())
      .map((item) => ({
        studentId: item.studentId,
        studentName: item.studentName,
        gradeLevel: item.gradeLevel,
        programName: item.programName,
        count: item.count,
        avgPct: item.count > 0 ? Math.round(item.totalPct / item.count) : 0,
        highestPct: item.count > 0 ? item.highestPct : 0,
        lowestPct: item.count > 0 ? item.lowestPct : 0,
        subjectsText: item.subjects.size > 0 ? Array.from(item.subjects).join(', ') : '-',
      }))
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  }, [students, monthRecords, studentFilter]);

  const kpiStats = useMemo(() => {
    const source = viewMode === 'recap' ? monthRecords : filtered;
    if (source.length === 0) {
      return { total: 0, avgPct: 0, highestPct: 0, passedCount: 0 };
    }
    let totalPct = 0;
    let highestPct = 0;
    let passedCount = 0;
    for (const rec of source) {
      const pct = Math.round((rec.score / Math.max(1, rec.maxScore)) * 100);
      totalPct += pct;
      highestPct = Math.max(highestPct, pct);
      if (pct >= 75) passedCount += 1;
    }
    return {
      total: source.length,
      avgPct: Math.round(totalPct / source.length),
      highestPct,
      passedCount,
    };
  }, [viewMode, monthRecords, filtered]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const periodText = formatMonthId(selectedMonth);
    const bimbelTitle = settings?.bimbelName || 'Bimble Easy';
    const rows: (string | number)[][] = [
      [`REKAP PENILAIAN SISWA - ${bimbelTitle.toUpperCase()}`],
      [
        `Periode: ${periodText}`,
        `Dicetak oleh: ${userProfile.displayName}`,
        `Tanggal Unduh: ${formatDateId(todayIsoDate())}`,
      ],
      [],
      ['RINGKASAN NILAI BULANAN PER SISWA'],
      [
        'No',
        'Nama Siswa',
        'Jenjang',
        'Program',
        'Jumlah Evaluasi',
        'Rata-rata (%)',
        'Nilai Tertinggi (%)',
        'Nilai Terendah (%)',
        'Mata Pelajaran Dinilai',
      ],
    ];

    monthlyRecap.forEach((row, idx) => {
      rows.push([
        idx + 1,
        row.studentName,
        row.gradeLevel,
        row.programName,
        row.count,
        row.count > 0 ? `${row.avgPct}%` : '-',
        row.count > 0 ? `${row.highestPct}%` : '-',
        row.count > 0 ? `${row.lowestPct}%` : '-',
        row.subjectsText,
      ]);
    });

    rows.push([]);
    rows.push([`RINCIAN HASIL EVALUASI BULAN ${periodText.toUpperCase()}`]);
    rows.push([
      'Tanggal',
      'Siswa',
      'Program',
      'Mata Pelajaran',
      'Jenis Evaluasi',
      'Judul Materi',
      'Nilai',
      'Skor Maksimal',
      'Persentase (%)',
      'Catatan Tutor',
    ]);

    const exportLogs = viewMode === 'recap' ? monthRecords : filtered;
    exportLogs.forEach((rec) => {
      const pct = Math.round((rec.score / Math.max(1, rec.maxScore)) * 100);
      rows.push([
        rec.date,
        rec.studentName,
        rec.programName,
        rec.subject,
        ASSESSMENT_TYPE_LABELS[rec.assessmentType],
        rec.title,
        rec.score,
        rec.maxScore,
        `${pct}%`,
        rec.feedback || '-',
      ]);
    });

    downloadCsvFile(`rekap-penilaian-siswa-${selectedMonth}.csv`, rows);
  };

  const openEdit = (rec: AssessmentRecord) => {
    setEditing(rec);
    setForm({
      studentId: rec.studentId,
      subject: rec.subject,
      assessmentType: rec.assessmentType,
      title: rec.title,
      score: rec.score,
      maxScore: rec.maxScore,
      date: rec.date,
      feedback: rec.feedback,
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
    setSaving(true);
    setErrorMsg('');
    try {
      await saveAssessment(
        stu,
        {
          subject: form.subject,
          assessmentType: form.assessmentType,
          title: form.title,
          score: form.score,
          maxScore: form.maxScore,
          date: form.date,
          feedback: form.feedback,
        },
        userProfile.uid,
        editing
      );
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan laporan nilai.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      await removeAssessment(id);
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
                ? 'REKAP PENILAIAN SISWA BULANAN'
                : 'LAPORAN PENILAIAN & EVALUASI SISWA'}
            </div>
            <div className="text-xs text-slate-600">Periode: {formatMonthId(selectedMonth)}</div>
            <div className="text-xs text-slate-500">Dicetak: {formatDateId(todayIsoDate())}</div>
          </div>
        </div>
      </div>

      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Laporan &amp; Rekap Penilaian Siswa
          </h1>
          <p className="text-sm text-slate-600">
            Rekap nilai latihan harian, kuis, evaluasi bulanan, tryout, serta rincian rata-rata tiap bulan.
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
              <span>Input Nilai</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Switch & Month Filter */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewMode('log')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              viewMode === 'log'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Daftar Nilai</span>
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

          {viewMode === 'log' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filterByMonthInLog}
                onChange={(e) => setFilterByMonthInLog(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Hanya bulan terpilih</span>
            </label>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="no-print flex flex-wrap items-center gap-3">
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
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
        >
          <option value="all">Semua Mata Pelajaran</option>
          {subjectsList.map((subj) => (
            <option key={subj} value={subj}>
              {subj}
            </option>
          ))}
        </select>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">
            Total Evaluasi {viewMode === 'recap' ? `(${formatMonthId(selectedMonth)})` : ''}
          </div>
          <div className="text-lg font-bold text-slate-900 tabular-nums mt-1">
            {kpiStats.total} nilai
          </div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rata-rata Capaian</div>
          <div className="text-lg font-bold text-sky-700 tabular-nums mt-1">
            {kpiStats.total > 0 ? `${kpiStats.avgPct}%` : '-'}
          </div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Skor Tertinggi</div>
          <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
            {kpiStats.total > 0 ? `${kpiStats.highestPct}%` : '-'}
          </div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Tuntas (&ge; 75%)</div>
          <div className="text-lg font-bold text-amber-700 tabular-nums mt-1">
            {kpiStats.passedCount} / {kpiStats.total}
          </div>
        </div>
      </div>

      {viewMode === 'recap' ? (
        <div className="space-y-6">
          <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Ringkasan Nilai Bulanan — {formatMonthId(selectedMonth)}
                </h2>
                <p className="text-xs text-slate-500">
                  Rekap rata-rata nilai, skor tertinggi/terendah, dan mapel yang dievaluasi per siswa.
                </p>
              </div>
              <span className="text-xs font-semibold text-sky-700">
                {monthlyRecap.length} siswa · {monthRecords.length} evaluasi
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
                      <th className="py-2.5 px-4 text-center">Jml Evaluasi</th>
                      <th className="py-2.5 px-4 text-right">Rata-rata</th>
                      <th className="py-2.5 px-4 text-right">Tertinggi</th>
                      <th className="py-2.5 px-4 text-right">Terendah</th>
                      <th className="py-2.5 px-4">Mata Pelajaran</th>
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
                        <td className="py-2.5 px-4 text-right tabular-nums">
                          {row.count > 0 ? (
                            <span
                              className={`font-bold ${
                                row.avgPct >= 75
                                  ? 'text-emerald-700'
                                  : row.avgPct >= 60
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {row.avgPct}%
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                          {row.count > 0 ? `${row.highestPct}%` : '-'}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                          {row.count > 0 ? `${row.lowestPct}%` : '-'}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs">
                          {row.subjectsText}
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
                Rincian Evaluasi Bulan {formatMonthId(selectedMonth)}
              </h3>
            </div>
            {monthRecords.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Tanggal</th>
                      <th className="py-2.5 px-4">Siswa</th>
                      <th className="py-2.5 px-4">Evaluasi &amp; Mapel</th>
                      <th className="py-2.5 px-4 text-right">Nilai</th>
                      <th className="py-2.5 px-4">Catatan Tutor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthRecords.map((rec) => {
                      const pct = Math.round((rec.score / Math.max(1, rec.maxScore)) * 100);
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 tabular-nums whitespace-nowrap text-slate-700">
                            {formatDateId(rec.date)}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-slate-900">{rec.studentName}</div>
                            <div className="text-xs text-slate-500">{rec.programName}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-slate-900">{rec.title}</div>
                            <div className="text-xs text-slate-500">
                              {rec.subject} · {ASSESSMENT_TYPE_LABELS[rec.assessmentType]}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap">
                            <span
                              className={`font-bold ${
                                pct >= 75
                                  ? 'text-emerald-700'
                                  : pct >= 60
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {rec.score}
                            </span>
                            <span className="text-xs text-slate-400">
                              {' '}
                              / {rec.maxScore} ({pct}%)
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs">
                            {rec.feedback || '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500">
                Belum ada catatan penilaian siswa pada bulan {formatMonthId(selectedMonth)}.
              </div>
            )}
          </div>
        </div>
      ) : filtered.length > 0 ? (
        <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Siswa</th>
                  <th className="py-3 px-4">Evaluasi &amp; Mapel</th>
                  <th className="py-3 px-4 text-right">Nilai</th>
                  <th className="py-3 px-4">Catatan Tutor</th>
                  {canEdit && <th className="no-print py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((rec) => {
                  const pct = Math.round((rec.score / Math.max(1, rec.maxScore)) * 100);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 tabular-nums whitespace-nowrap text-slate-700">
                        {formatDateId(rec.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{rec.studentName}</div>
                        <div className="text-xs text-slate-500">{rec.programName}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{rec.title}</div>
                        <div className="text-xs text-slate-500">
                          {rec.subject} · {ASSESSMENT_TYPE_LABELS[rec.assessmentType]}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                        <span
                          className={`text-sm font-bold ${
                            pct >= 75
                              ? 'text-emerald-700'
                              : pct >= 60
                              ? 'text-amber-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {rec.score}
                        </span>
                        <span className="text-xs text-slate-400">
                          {' '}
                          / {rec.maxScore} ({pct}%)
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                        {rec.feedback || '-'}
                      </td>
                      {canEdit && (
                        <td className="no-print py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(rec)}
                              className="p-1.5 text-slate-500 hover:text-sky-700 rounded"
                              title="Edit nilai"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(rec.id)}
                              disabled={saving}
                              className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                              title="Hapus nilai"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-900">Belum ada laporan penilaian</div>
          <p className="text-xs text-slate-500">
            Nilai kuis, latihan, dan evaluasi siswa akan muncul di sini setelah diinput oleh Tutor atau Admin.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="no-print inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Input Nilai Pertama</span>
            </button>
          )}
        </div>
      )}

      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Penilaian Siswa' : 'Input Laporan Penilaian'}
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mata Pelajaran / Materi
                  </label>
                  <input
                    type="text"
                    required
                    list="subject-presets"
                    maxLength={FIELD_LIMITS.subject}
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="Calistung / Matematika / B. Inggris"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <datalist id="subject-presets">
                    <option value="Pra Calistung" />
                    <option value="Membaca & Menulis" />
                    <option value="Berhitung" />
                    <option value="Matematika" />
                    <option value="IPA" />
                    <option value="Bahasa Indonesia" />
                    <option value="Bahasa Inggris" />
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Evaluasi
                  </label>
                  <select
                    value={form.assessmentType}
                    onChange={(e) =>
                      setForm({ ...form, assessmentType: e.target.value as AssessmentType })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="latihan">Latihan Harian</option>
                    <option value="kuis">Kuis</option>
                    <option value="evaluasi_bulanan">Evaluasi Bulanan</option>
                    <option value="tryout">Tryout</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Evaluasi / Materi
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.title}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Kuis Membaca Suku Kata / Bab Pecahan"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nilai</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    required
                    value={form.score}
                    onChange={(e) => setForm({ ...form, score: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Skor Maks
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={form.maxScore}
                    onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan &amp; Umpan Balik Tutor
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.feedback}
                  value={form.feedback}
                  onChange={(e) => setForm({ ...form, feedback: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              {existingAssessmentDup && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
                  <div className="flex items-start gap-2 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">Done · Nilai Evaluasi Ini Sudah Tercatat</div>
                      <p className="text-emerald-800 mt-0.5">
                        Nilai "{existingAssessmentDup.title}" ({existingAssessmentDup.subject}) untuk{' '}
                        {existingAssessmentDup.studentName} pada{' '}
                        {formatDateId(existingAssessmentDup.date)} sudah diinput (
                        {existingAssessmentDup.score}/{existingAssessmentDup.maxScore}). Gunakan
                        Edit agar data tidak ganda.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => openEdit(existingAssessmentDup)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-md"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Ubah Nilai Ini</span>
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
                  disabled={saving || Boolean(existingAssessmentDup)}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Nilai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
