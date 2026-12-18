import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  Download,
  ListChecks,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import {
  ATTENDANCE_STATUS_LABELS,
  currentMonthIso,
  downloadCsvFile,
  formatDateId,
  formatDateWithWeekdayId,
  formatMonthId,
  getMonthDaysList,
  todayIsoDate,
} from '../../lib/utils';
import {
  removeAttendance,
  saveAttendance,
  saveBatchAttendance,
} from '../../services/bimbelService';
import {
  AttendanceRecord,
  AttendanceStatus,
  BimbelSettings,
  FIELD_LIMITS,
  Student,
  UserAccount,
} from '../../types/bimbel';

interface AttendanceViewProps {
  attendance: AttendanceRecord[];
  students: Student[];
  settings?: BimbelSettings;
  userProfile: UserAccount;
  autoOpenAdd?: boolean;
  onConsumeAutoOpen?: () => void;
  onRefresh: () => Promise<void>;
}

interface MonthlyStudentSummary {
  studentId: string;
  studentName: string;
  gradeLevel: string;
  programName: string;
  tutorName: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  total: number;
  rate: number;
}

interface DateRecapGroup {
  date: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  records: AttendanceRecord[];
}

const STATUS_SHORT_CODE: Record<AttendanceStatus, string> = {
  hadir: 'H',
  izin: 'I',
  sakit: 'S',
  alpa: 'A',
};

export function AttendanceView({
  attendance,
  students,
  settings,
  userProfile,
  autoOpenAdd,
  onConsumeAutoOpen,
  onRefresh,
}: AttendanceViewProps) {
  const canEdit = userProfile.role === 'admin' || userProfile.role === 'tutor';
  const [viewMode, setViewMode] = useState<'daily' | 'daily_recap' | 'monthly_recap'>('daily');
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [selectedMonth, setSelectedMonth] = useState(currentMonthIso());
  const [studentFilter, setStudentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editing, setEditing] = useState<AttendanceRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    studentId: '',
    date: todayIsoDate(),
    status: 'hadir' as AttendanceStatus,
    topic: '',
    notes: '',
  });

  const [batchDate, setBatchDate] = useState(todayIsoDate());
  const [batchTopic, setBatchTopic] = useState('');
  const [batchStatuses, setBatchStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [batchSelected, setBatchSelected] = useState<Record<string, boolean>>({});

  const openCreate = (preselectedStudentId?: string, targetDate?: string) => {
    const activeDate = targetDate || selectedDate || todayIsoDate();
    const recordedSet = new Set(
      attendance.filter((a) => a.date === activeDate).map((a) => a.studentId)
    );
    const firstPending = students.find((s) => s.status === 'aktif' && !recordedSet.has(s.id));
    setEditing(null);
    setForm({
      studentId: preselectedStudentId || firstPending?.id || students[0]?.id || '',
      date: activeDate,
      status: 'hadir',
      topic: '',
      notes: '',
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenAdd && canEdit) {
      openCreate(undefined, todayIsoDate());
      onConsumeAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAdd, canEdit]);

  const existingAttendanceForDay = useMemo(() => {
    if (editing || !form.studentId || !form.date) return null;
    return attendance.find((a) => a.studentId === form.studentId && a.date === form.date) || null;
  }, [attendance, editing, form.studentId, form.date]);

  const batchExistingMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of attendance) {
      if (rec.date === batchDate && !map.has(rec.studentId)) {
        map.set(rec.studentId, rec);
      }
    }
    return map;
  }, [attendance, batchDate]);

  useEffect(() => {
    if (!batchModalOpen) return;
    setBatchSelected((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const stu of students) {
        if (batchExistingMap.has(stu.id) && next[stu.id]) {
          next[stu.id] = false;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [batchModalOpen, batchExistingMap, students]);

  const openBatchCreate = (targetDate?: string) => {
    const activeDate = targetDate || selectedDate || todayIsoDate();
    const activeList = students.filter((s) => s.status === 'aktif');
    const recordedSet = new Set(
      attendance.filter((a) => a.date === activeDate).map((a) => a.studentId)
    );
    const initialStatuses: Record<string, AttendanceStatus> = {};
    const initialSelected: Record<string, boolean> = {};
    for (const s of activeList) {
      initialStatuses[s.id] = 'hadir';
      initialSelected[s.id] = !recordedSet.has(s.id);
    }
    setBatchDate(activeDate);
    setBatchTopic('');
    setBatchStatuses(initialStatuses);
    setBatchSelected(initialSelected);
    setErrorMsg('');
    setBatchModalOpen(true);
  };

  // --- Daily Tab Data (strictly selectedDate) ---
  const dailyRecords = useMemo(() => {
    return attendance.filter((rec) => {
      if (rec.date !== selectedDate) return false;
      if (studentFilter !== 'all' && rec.studentId !== studentFilter) return false;
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      return true;
    });
  }, [attendance, selectedDate, studentFilter, statusFilter]);

  const dailyRecordByStudentId = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of attendance) {
      if (rec.date === selectedDate && !map.has(rec.studentId)) {
        map.set(rec.studentId, rec);
      }
    }
    return map;
  }, [attendance, selectedDate]);

  const dailyRosterRows = useMemo(() => {
    const targetStudents =
      studentFilter === 'all' ? students : students.filter((s) => s.id === studentFilter);

    const rows = targetStudents
      .map((stu) => {
        const record = dailyRecordByStudentId.get(stu.id) || null;
        return { student: stu, record };
      })
      .filter((item) => {
        if (!canEdit) {
          // Parents only see recorded attendance for that day
          return Boolean(item.record) && (statusFilter === 'all' || item.record?.status === statusFilter);
        }
        if (statusFilter !== 'all') {
          return item.record?.status === statusFilter;
        }
        return item.student.status === 'aktif' || Boolean(item.record);
      });

    // Include any records on selectedDate whose student was removed/not in list
    const coveredIds = new Set(rows.map((r) => r.student.id));
    for (const rec of dailyRecords) {
      if (!coveredIds.has(rec.studentId)) {
        rows.push({
          student: {
            id: rec.studentId,
            name: rec.studentName,
            gradeLevel: '-',
            schoolName: '',
            programId: rec.programId,
            programName: rec.programName,
            tutorId: rec.tutorId,
            tutorName: rec.tutorName,
            tutorWhatsapp: '',
            parentName: '',
            parentEmail: rec.parentEmail,
            parentUid: rec.parentUid,
            parentWhatsapp: '',
            billingScheme: 'per_bulan',
            sppAmount: 0,
            status: 'aktif',
            notes: '',
            createdBy: rec.recordedBy,
          },
          record: rec,
        });
      }
    }

    return rows.sort((a, b) => {
      // Pending students first so tutors immediately see who still needs daily check-in
      if (canEdit && statusFilter === 'all') {
        const aDone = a.record ? 1 : 0;
        const bDone = b.record ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
      }
      return a.student.name.localeCompare(b.student.name);
    });
  }, [students, studentFilter, dailyRecordByStudentId, canEdit, statusFilter, dailyRecords]);

  // --- Monthly & Per-Date Recap Data (strictly selectedMonth) ---
  const monthRecords = useMemo(() => {
    return attendance.filter((rec) => {
      if (selectedMonth && !rec.date.startsWith(selectedMonth)) return false;
      if (studentFilter !== 'all' && rec.studentId !== studentFilter) return false;
      return true;
    });
  }, [attendance, selectedMonth, studentFilter]);

  const monthDays = useMemo(() => getMonthDaysList(selectedMonth), [selectedMonth]);

  const matrixLookup = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of monthRecords) {
      map.set(`${rec.studentId}__${rec.date}`, rec);
    }
    return map;
  }, [monthRecords]);

  const dateRecapGroups = useMemo<DateRecapGroup[]>(() => {
    const map = new Map<string, DateRecapGroup>();
    for (const rec of monthRecords) {
      let grp = map.get(rec.date);
      if (!grp) {
        grp = {
          date: rec.date,
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpa: 0,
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
        records: [...g.records].sort((a, b) => a.studentName.localeCompare(b.studentName)),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthRecords]);

  const monthlyRecap = useMemo<MonthlyStudentSummary[]>(() => {
    const map = new Map<string, MonthlyStudentSummary>();

    const targetStudents =
      studentFilter === 'all' ? students : students.filter((s) => s.id === studentFilter);

    for (const stu of targetStudents) {
      map.set(stu.id, {
        studentId: stu.id,
        studentName: stu.name,
        gradeLevel: stu.gradeLevel,
        programName: stu.programName,
        tutorName: stu.tutorName,
        hadir: 0,
        izin: 0,
        sakit: 0,
        alpa: 0,
        total: 0,
        rate: 0,
      });
    }

    for (const rec of monthRecords) {
      let item = map.get(rec.studentId);
      if (!item) {
        item = {
          studentId: rec.studentId,
          studentName: rec.studentName,
          gradeLevel: '-',
          programName: rec.programName,
          tutorName: rec.tutorName,
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpa: 0,
          total: 0,
          rate: 0,
        };
        map.set(rec.studentId, item);
      }
      item[rec.status] += 1;
      item.total += 1;
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        rate: item.total > 0 ? Math.round((item.hadir / item.total) * 100) : 0,
      }))
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  }, [students, monthRecords, studentFilter]);

  const counts = useMemo(() => {
    const source =
      viewMode === 'daily'
        ? attendance.filter(
            (rec) =>
              rec.date === selectedDate &&
              (studentFilter === 'all' || rec.studentId === studentFilter)
          )
        : monthRecords;
    return {
      hadir: source.filter((r) => r.status === 'hadir').length,
      izin: source.filter((r) => r.status === 'izin').length,
      sakit: source.filter((r) => r.status === 'sakit').length,
      alpa: source.filter((r) => r.status === 'alpa').length,
    };
  }, [viewMode, attendance, selectedDate, studentFilter, monthRecords]);

  const activeStudentsCount = useMemo(
    () =>
      students.filter((s) => s.status === 'aktif' && (studentFilter === 'all' || s.id === studentFilter))
        .length,
    [students, studentFilter]
  );

  const recordedOnSelectedDateCount = useMemo(
    () =>
      students.filter(
        (s) =>
          s.status === 'aktif' &&
          (studentFilter === 'all' || s.id === studentFilter) &&
          dailyRecordByStudentId.has(s.id)
      ).length,
    [students, studentFilter, dailyRecordByStudentId]
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const bimbelTitle = settings?.bimbelName || 'Bimble Easy';

    if (viewMode === 'daily') {
      const rows: (string | number)[][] = [
        [`ABSENSI HARIAN SISWA - ${bimbelTitle.toUpperCase()}`],
        [
          `Tanggal: ${formatDateWithWeekdayId(selectedDate)}`,
          `Dicetak oleh: ${userProfile.displayName}`,
          `Tanggal Unduh: ${formatDateId(todayIsoDate())}`,
        ],
        [],
        ['No', 'Nama Siswa', 'Jenjang', 'Program', 'Status Kehadiran', 'Materi', 'Catatan', 'Tutor'],
      ];

      dailyRosterRows.forEach((row, idx) => {
        rows.push([
          idx + 1,
          row.student.name,
          row.student.gradeLevel,
          row.student.programName,
          row.record ? ATTENDANCE_STATUS_LABELS[row.record.status] : 'Belum Diabsen',
          row.record?.topic || '-',
          row.record?.notes || '-',
          row.record?.tutorName || row.student.tutorName || '-',
        ]);
      });

      downloadCsvFile(`absensi-harian-siswa-${selectedDate}.csv`, rows);
      return;
    }

    const periodText = formatMonthId(selectedMonth);
    const rows: (string | number)[][] = [
      [`REKAP ABSENSI HARIAN & BULANAN SISWA - ${bimbelTitle.toUpperCase()}`],
      [
        `Periode: ${periodText}`,
        `Dicetak oleh: ${userProfile.displayName}`,
        `Tanggal Unduh: ${formatDateId(todayIsoDate())}`,
      ],
      [],
      [`MATRIKS ABSENSI HARIAN PER TANGGAL (${periodText.toUpperCase()})`],
      ['Keterangan: H = Hadir, I = Izin, S = Sakit, A = Alpa'],
      [
        'No',
        'Nama Siswa',
        'Program',
        ...monthDays.map((d) => String(d.dayNum)),
        'Hadir',
        'Izin',
        'Sakit',
        'Alpa',
        'Total',
        'Kehadiran (%)',
      ],
    ];

    monthlyRecap.forEach((row, idx) => {
      const dayCells = monthDays.map((d) => {
        const rec = matrixLookup.get(`${row.studentId}__${d.date}`);
        return rec ? STATUS_SHORT_CODE[rec.status] : '-';
      });
      rows.push([
        idx + 1,
        row.studentName,
        row.programName,
        ...dayCells,
        row.hadir,
        row.izin,
        row.sakit,
        row.alpa,
        row.total,
        row.total > 0 ? `${row.rate}%` : '-',
      ]);
    });

    rows.push([]);
    rows.push([`RINGKASAN PER TANGGAL BULAN ${periodText.toUpperCase()}`]);
    rows.push(['Tanggal', 'Hari & Tanggal', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Total Siswa Diabsen']);
    dateRecapGroups.forEach((grp) => {
      rows.push([
        grp.date,
        formatDateWithWeekdayId(grp.date),
        grp.hadir,
        grp.izin,
        grp.sakit,
        grp.alpa,
        grp.records.length,
      ]);
    });

    rows.push([]);
    rows.push([`RINCIAN ABSENSI PER TANGGAL BULAN ${periodText.toUpperCase()}`]);
    rows.push(['Tanggal', 'Nama Siswa', 'Program', 'Materi Pertemuan', 'Status', 'Catatan', 'Tutor']);

    monthRecords.forEach((rec) => {
      rows.push([
        rec.date,
        rec.studentName,
        rec.programName,
        rec.topic || '-',
        ATTENDANCE_STATUS_LABELS[rec.status],
        rec.notes || '-',
        rec.tutorName,
      ]);
    });

    downloadCsvFile(`rekap-harian-per-tanggal-siswa-${selectedMonth}.csv`, rows);
  };

  const openEdit = (rec: AttendanceRecord) => {
    setEditing(rec);
    setForm({
      studentId: rec.studentId,
      date: rec.date,
      status: rec.status,
      topic: rec.topic,
      notes: rec.notes,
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
      await saveAttendance(
        stu,
        {
          date: form.date,
          status: form.status,
          topic: form.topic,
          notes: form.notes,
        },
        userProfile.uid,
        editing
      );
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan absensi.');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const entries = students
      .filter((s) => batchSelected[s.id] && !batchExistingMap.has(s.id))
      .map((student) => ({
        student,
        status: batchStatuses[student.id] || 'hadir',
        notes: '',
      }));

    if (entries.length === 0) {
      setErrorMsg('Pilih minimal satu siswa yang belum diabsen pada tanggal tersebut.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await saveBatchAttendance(entries, batchDate, batchTopic, userProfile.uid);
      await onRefresh();
      setBatchModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan absensi massal.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      await removeAttendance(id);
      await onRefresh();
    } finally {
      setSaving(false);
    }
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
              {viewMode === 'daily'
                ? 'ABSENSI HARIAN SISWA'
                : viewMode === 'daily_recap'
                ? 'REKAPAN ABSENSI HARIAN PER TANGGAL'
                : 'REKAPAN ABSENSI SISWA BULANAN'}
            </div>
            <div className="text-xs text-slate-600">
              {viewMode === 'daily'
                ? `Tanggal: ${formatDateWithWeekdayId(selectedDate)}`
                : `Periode: ${formatMonthId(selectedMonth)}`}
            </div>
            <div className="text-xs text-slate-500">
              Dicetak: {formatDateId(todayIsoDate())}
            </div>
          </div>
        </div>
      </div>

      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Absensi Harian &amp; Rekap Harian per Tanggal Siswa
          </h1>
          <p className="text-sm text-slate-600">
            Lembar absen harian baru setiap tanggal, terpisah dari rekapan harian per tanggal dan rekap bulanan.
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
                  onClick={() => openBatchCreate(selectedDate)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-amber-100 border border-amber-300 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <CheckSquare className="w-4 h-4 text-amber-800" />
                  <span>Absensi Massal</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openCreate(undefined, selectedDate)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Absensi</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Switcher + Contextual Date / Month Picker */}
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
        </div>

        {viewMode === 'daily' ? (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="student-att-date" className="text-xs font-semibold text-slate-600">
              Tanggal Absen:
            </label>
            <input
              id="student-att-date"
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
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="student-att-month" className="text-xs font-semibold text-slate-600">
              Bulan:
            </label>
            <input
              id="student-att-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        )}
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">
            Hadir {viewMode === 'daily' ? `(${formatDateId(selectedDate)})` : `(${formatMonthId(selectedMonth)})`}
          </div>
          <div className="text-xl font-bold text-emerald-700 tabular-nums mt-1">{counts.hadir}</div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Izin</div>
          <div className="text-xl font-bold text-amber-700 tabular-nums mt-1">{counts.izin}</div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Sakit</div>
          <div className="text-xl font-bold text-amber-700 tabular-nums mt-1">{counts.sakit}</div>
        </div>
        <div className="print-card bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Alpa</div>
          <div className="text-xl font-bold text-rose-700 tabular-nums mt-1">{counts.alpa}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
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

        {viewMode === 'daily' && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['all', 'hadir', 'izin', 'sakit', 'alpa'] as const).map((st) => (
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
                {st === 'all' ? 'Semua' : ATTENDANCE_STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* VIEW 1: DAILY SHEET (Fresh every day) */}
      {viewMode === 'daily' && (
        <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-sky-50/40">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Absen Harian Siswa — {formatDateWithWeekdayId(selectedDate)}
              </h2>
              <p className="text-xs text-slate-600">
                {selectedDate === todayIsoDate()
                  ? 'Lembar absensi hari ini. Setiap pergantian hari, lembar absen dimulai baru dan bersih.'
                  : `Menampilkan lembar absensi khusus tanggal ${formatDateId(selectedDate)}.`}
              </p>
            </div>
            {canEdit && (
              <div className="text-xs font-semibold text-sky-800 bg-white border border-sky-200 px-3 py-1.5 rounded-lg tabular-nums">
                Sudah Diabsen: {recordedOnSelectedDateCount} / {activeStudentsCount} siswa aktif
              </div>
            )}
          </div>

          {dailyRosterRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">No</th>
                    <th className="py-3 px-4">Siswa &amp; Program</th>
                    <th className="py-3 px-4">Status Tanggal Ini</th>
                    <th className="py-3 px-4">Materi &amp; Catatan</th>
                    <th className="py-3 px-4">Tutor</th>
                    {canEdit && <th className="no-print py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {dailyRosterRows.map(({ student: stu, record: rec }, idx) => (
                    <tr
                      key={stu.id}
                      className={rec ? 'hover:bg-slate-50/70' : 'bg-amber-50/20 hover:bg-amber-50/40'}
                    >
                      <td className="py-3 px-4 text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{stu.name}</div>
                        <div className="text-xs text-slate-500">
                          {stu.gradeLevel} · {stu.programName}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {rec ? (
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              rec.status === 'hadir'
                                ? 'text-emerald-700'
                                : rec.status === 'alpa'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Done · {ATTENDANCE_STATUS_LABELS[rec.status]}</span>
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-400">
                            Belum Diabsen
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800">{rec?.topic || '-'}</div>
                        {rec?.notes && <div className="text-xs text-slate-500">{rec.notes}</div>}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {rec?.tutorName || stu.tutorName || '-'}
                      </td>
                      {canEdit && (
                        <td className="no-print py-3 px-4 text-right whitespace-nowrap">
                          {rec ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(rec)}
                                className="p-1.5 text-slate-500 hover:text-sky-700 rounded"
                                title="Edit absensi"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(rec.id)}
                                disabled={saving}
                                className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                                title="Hapus absensi"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openCreate(stu.id, selectedDate)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-md"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Catat Absen</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center space-y-3">
              <div className="text-sm font-semibold text-slate-900">
                Belum ada catatan absensi pada {formatDateWithWeekdayId(selectedDate)}
              </div>
              <p className="text-xs text-slate-500">
                {canEdit
                  ? 'Klik tombol Catat Absensi untuk mulai mengisi kehadiran hari ini.'
                  : 'Rekapan kehadiran bulan ini dapat dilihat pada tab Rekap Harian per Tanggal atau Rekap Bulanan.'}
              </p>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => openCreate(undefined, selectedDate)}
                  className="no-print inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  <span>Catat Absensi Hari Ini</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setViewMode('daily_recap')}
                  className="no-print inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg"
                >
                  <CalendarDays className="w-4 h-4" />
                  <span>Lihat Rekap Harian per Tanggal</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: PER-DATE DAILY RECAP ACROSS THE MONTH */}
      {viewMode === 'daily_recap' && (
        <div className="space-y-6">
          {/* Matrix Grid: Date 1..31 per student */}
          <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-sky-50/40">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Matriks Absensi Harian per Tanggal — {formatMonthId(selectedMonth)}
                </h2>
                <p className="text-xs text-slate-600">
                  Keterangan: <span className="font-semibold text-emerald-700">H</span> = Hadir,{' '}
                  <span className="font-semibold text-amber-700">I</span> = Izin,{' '}
                  <span className="font-semibold text-amber-700">S</span> = Sakit,{' '}
                  <span className="font-semibold text-rose-700">A</span> = Alpa.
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
                        Nama Siswa
                      </th>
                      {monthDays.map((d) => (
                        <th
                          key={d.date}
                          className="py-2 px-1.5 text-center tabular-nums min-w-[26px] border-r border-slate-100"
                        >
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => jumpToDailyDate(d.date)}
                              title={`Buka absen harian tanggal ${formatDateId(d.date)}`}
                              className="hover:text-sky-700 hover:underline font-semibold"
                            >
                              {d.dayNum}
                            </button>
                          ) : (
                            d.dayNum
                          )}
                        </th>
                      ))}
                      <th className="py-2 px-2 text-center text-emerald-700 bg-slate-50">H</th>
                      <th className="py-2 px-2 text-center text-amber-700 bg-slate-50">I</th>
                      <th className="py-2 px-2 text-center text-amber-700 bg-slate-50">S</th>
                      <th className="py-2 px-2 text-center text-rose-700 bg-slate-50">A</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monthlyRecap.map((stu) => (
                      <tr key={stu.studentId} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 sticky left-0 bg-white z-10 border-r border-slate-200">
                          <div className="font-semibold text-slate-900 truncate max-w-[160px]">
                            {stu.studentName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[160px]">
                            {stu.gradeLevel}
                          </div>
                        </td>
                        {monthDays.map((d) => {
                          const rec = matrixLookup.get(`${stu.studentId}__${d.date}`);
                          return (
                            <td
                              key={d.date}
                              title={
                                rec
                                  ? `${formatDateId(d.date)} · ${ATTENDANCE_STATUS_LABELS[rec.status]}${
                                      rec.topic ? ` (${rec.topic})` : ''
                                    }`
                                  : formatDateId(d.date)
                              }
                              className="py-2 px-1 text-center tabular-nums border-r border-slate-100 font-bold"
                            >
                              {rec ? (
                                <span
                                  className={
                                    rec.status === 'hadir'
                                      ? 'text-emerald-700'
                                      : rec.status === 'alpa'
                                      ? 'text-rose-700'
                                      : 'text-amber-700'
                                  }
                                >
                                  {STATUS_SHORT_CODE[rec.status]}
                                </span>
                              ) : (
                                <span className="text-slate-300 font-normal">·</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2 px-2 text-center font-bold text-emerald-700 tabular-nums">
                          {stu.hadir}
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-amber-700 tabular-nums">
                          {stu.izin}
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-amber-700 tabular-nums">
                          {stu.sakit}
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-rose-700 tabular-nums">
                          {stu.alpa}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada data siswa pada bulan {formatMonthId(selectedMonth)}.
              </div>
            )}
          </div>

          {/* Date-by-date grouped cards */}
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
                        <span className="font-semibold text-amber-700">Izin: {grp.izin}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-semibold text-amber-700">Sakit: {grp.sakit}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-semibold text-rose-700">Alpa: {grp.alpa}</span>
                      </div>
                    </div>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => jumpToDailyDate(grp.date)}
                        className="no-print text-xs font-semibold text-sky-700 hover:text-sky-800 underline"
                      >
                        Kelola Absen Tanggal Ini
                      </button>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                          <th className="py-2 px-4">Siswa</th>
                          <th className="py-2 px-4">Program</th>
                          <th className="py-2 px-4">Materi</th>
                          <th className="py-2 px-4">Status</th>
                          <th className="py-2 px-4">Tutor</th>
                          {canEdit && <th className="no-print py-2 px-4 text-right">Aksi</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {grp.records.map((rec) => (
                          <tr key={rec.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-semibold text-slate-900">
                              {rec.studentName}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">{rec.programName}</td>
                            <td className="py-2.5 px-4 text-slate-700">
                              <div>{rec.topic || '-'}</div>
                              {rec.notes && <div className="text-[11px] text-slate-500">{rec.notes}</div>}
                            </td>
                            <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                              <span
                                className={
                                  rec.status === 'hadir'
                                    ? 'text-emerald-700'
                                    : rec.status === 'alpa'
                                    ? 'text-rose-700'
                                    : 'text-amber-700'
                                }
                              >
                                {ATTENDANCE_STATUS_LABELS[rec.status]}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">{rec.tutorName}</td>
                            {canEdit && (
                              <td className="no-print py-2.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEdit(rec)}
                                    className="p-1 text-slate-500 hover:text-sky-700 rounded"
                                    title="Edit absensi"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(rec.id)}
                                    disabled={saving}
                                    className="p-1 text-slate-500 hover:text-rose-700 rounded"
                                    title="Hapus absensi"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                Belum ada rekapan harian pada bulan {formatMonthId(selectedMonth)}.
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: MONTHLY SUMMARY RECAP */}
      {viewMode === 'monthly_recap' && (
        <div className="space-y-6">
          <div className="print-card bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-sky-50/40">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Rekap Kehadiran Siswa — {formatMonthId(selectedMonth)}
                </h2>
                <p className="text-xs text-slate-600">
                  Akumulasi total hadir, izin, sakit, alpa, dan persentase keaktifan siswa dalam 1 bulan penuh.
                </p>
              </div>
              <span className="text-xs font-semibold text-sky-700 tabular-nums">
                {monthlyRecap.length} siswa · {monthRecords.length} catatan pertemuan
              </span>
            </div>

            {monthlyRecap.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">No</th>
                      <th className="py-3 px-4">Siswa &amp; Jenjang</th>
                      <th className="py-3 px-4">Program &amp; Tutor</th>
                      <th className="py-3 px-4 text-center">Hadir</th>
                      <th className="py-3 px-4 text-center">Izin</th>
                      <th className="py-3 px-4 text-center">Sakit</th>
                      <th className="py-3 px-4 text-center">Alpa</th>
                      <th className="py-3 px-4 text-center">Total</th>
                      <th className="py-3 px-4 text-right">Kehadiran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthlyRecap.map((item, idx) => (
                      <tr key={item.studentId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{item.studentName}</div>
                          <div className="text-xs text-slate-500">{item.gradeLevel}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-xs font-medium text-slate-800">{item.programName}</div>
                          <div className="text-xs text-slate-500">{item.tutorName}</div>
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-emerald-700 tabular-nums">
                          {item.hadir}
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-amber-700 tabular-nums">
                          {item.izin}
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-amber-700 tabular-nums">
                          {item.sakit}
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-rose-700 tabular-nums">
                          {item.alpa}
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
                Belum ada data siswa atau absensi pada bulan {formatMonthId(selectedMonth)}.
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
                      <th className="py-2.5 px-4 text-center">Izin</th>
                      <th className="py-2.5 px-4 text-center">Sakit</th>
                      <th className="py-2.5 px-4 text-center">Alpa</th>
                      <th className="py-2.5 px-4 text-center">Total Siswa</th>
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
                          {grp.izin}
                        </td>
                        <td className="py-2.5 px-4 text-center font-semibold text-amber-700 tabular-nums">
                          {grp.sakit}
                        </td>
                        <td className="py-2.5 px-4 text-center font-semibold text-rose-700 tabular-nums">
                          {grp.alpa}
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

      {/* Single Attendance Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Catatan Absensi' : 'Catat Absensi Harian'}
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
                    Tanggal Pertemuan
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Kehadiran
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as AttendanceStatus })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="hadir">Hadir</option>
                    <option value="izin">Izin</option>
                    <option value="sakit">Sakit</option>
                    <option value="alpa">Alpa</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Materi / Topik Pembelajaran
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.topic}
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  placeholder="Contoh: Mengenal Huruf Vokal / Pecahan Campuran"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Sesi
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.notes}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              {existingAttendanceForDay && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
                  <div className="flex items-start gap-2 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">Done · Sudah Diabsen pada Tanggal Ini</div>
                      <p className="text-emerald-800 mt-0.5">
                        {existingAttendanceForDay.studentName} sudah tercatat{' '}
                        <span className="font-semibold">
                          {ATTENDANCE_STATUS_LABELS[existingAttendanceForDay.status]}
                        </span>{' '}
                        pada {formatDateId(form.date)}. Agar data tidak ganda, penambahan baru dikunci.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => openEdit(existingAttendanceForDay)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-md"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Ubah Absensi Ini</span>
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
                  disabled={saving || Boolean(existingAttendanceForDay)}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Absensi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Attendance Modal */}
      {batchModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Catat Absensi Harian Massal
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={batchDate}
                    onChange={(e) => setBatchDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Topik / Kegiatan Hari Ini
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.topic}
                    value={batchTopic}
                    onChange={(e) => setBatchTopic(e.target.value)}
                    placeholder="Contoh: Pertemuan Rutin"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span>
                  Siswa yang sudah diabsen pada {formatDateId(batchDate)} otomatis terkunci (Done).
                </span>
                <span className="font-semibold text-sky-700 tabular-nums">
                  {students.filter((s) => batchSelected[s.id] && !batchExistingMap.has(s.id)).length}{' '}
                  siap dicatat
                </span>
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {students.map((stu) => {
                  const existingRec = batchExistingMap.get(stu.id);
                  const isLocked = Boolean(existingRec);
                  return (
                    <div
                      key={stu.id}
                      className={`p-3 flex items-center justify-between gap-3 ${
                        isLocked ? 'bg-slate-50/80 opacity-85' : ''
                      }`}
                    >
                      <label
                        className={`flex items-center gap-2.5 min-w-0 ${
                          isLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                        }`}
                      >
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
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Done · {ATTENDANCE_STATUS_LABELS[existingRec.status]}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {stu.gradeLevel} · {stu.programName}
                          </div>
                        </div>
                      </label>

                      <select
                        disabled={isLocked || !batchSelected[stu.id]}
                        value={existingRec ? existingRec.status : batchStatuses[stu.id] || 'hadir'}
                        onChange={(e) =>
                          setBatchStatuses({
                            ...batchStatuses,
                            [stu.id]: e.target.value as AttendanceStatus,
                          })
                        }
                        className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                      >
                        <option value="hadir">Hadir</option>
                        <option value="izin">Izin</option>
                        <option value="sakit">Sakit</option>
                        <option value="alpa">Alpa</option>
                      </select>
                    </div>
                  );
                })}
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
                    students.filter((s) => batchSelected[s.id] && !batchExistingMap.has(s.id))
                      .length === 0
                  }
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Absensi Massal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
