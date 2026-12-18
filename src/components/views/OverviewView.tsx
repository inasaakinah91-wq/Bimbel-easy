import {
  Award,
  BookOpen,
  CalendarCheck,
  Database,
  GraduationCap,
  MessageCircle,
  Plus,
  QrCode,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  ATTENDANCE_STATUS_LABELS,
  BILLING_SCHEME_LABELS,
  buildWhatsappLink,
  formatDateId,
  formatRupiah,
  SPP_STATUS_LABELS,
} from '../../lib/utils';
import {
  AssessmentRecord,
  AttendanceRecord,
  BimbelSettings,
  Program,
  ProgressReport,
  SppRecord,
  Student,
  Tutor,
  UserAccount,
  WorkspaceTab,
} from '../../types/bimbel';

interface OverviewViewProps {
  userProfile: UserAccount;
  settings: BimbelSettings;
  programs: Program[];
  tutors: Tutor[];
  students: Student[];
  attendance: AttendanceRecord[];
  assessments: AssessmentRecord[];
  progressReports: ProgressReport[];
  sppRecords: SppRecord[];
  onNavigate: (tab: WorkspaceTab, openAdd?: boolean) => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

export function OverviewView({
  userProfile,
  settings,
  programs,
  tutors,
  students,
  attendance,
  assessments,
  progressReports,
  sppRecords,
  onNavigate,
  onSeedSampleData,
  seeding,
}: OverviewViewProps) {
  const isAdmin = userProfile.role === 'admin';
  const isTutor = userProfile.role === 'tutor';
  const isParent = userProfile.role === 'parent';

  const activeStudents = students.filter((s) => s.status === 'aktif').length;
  const totalSppPaid = sppRecords.reduce((acc, r) => acc + (r.amountPaid || 0), 0);
  const totalSppUnpaid = sppRecords.reduce(
    (acc, r) => acc + Math.max(0, (r.amountDue || 0) - (r.amountPaid || 0)),
    0
  );
  const hadirCount = attendance.filter((a) => a.status === 'hadir').length;
  const attendanceRate =
    attendance.length > 0 ? Math.round((hadirCount / attendance.length) * 100) : 0;

  const avgScore =
    assessments.length > 0
      ? Math.round(
          assessments.reduce(
            (sum, a) => sum + ((a.score || 0) / Math.max(1, a.maxScore || 100)) * 100,
            0
          ) / assessments.length
        )
      : 0;

  const adminWaUrl = buildWhatsappLink(
    settings.adminWhatsapp,
    `Halo Admin ${settings.bimbelName}, saya ${userProfile.displayName} ingin berkonsultasi.`
  );

  return (
    <div className="space-y-6">
      {/* Cheerful Welcome Header Banner */}
      <div className="bg-gradient-to-r from-sky-50 via-white to-amber-50/70 border border-sky-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-sky-700">
            {settings.bimbelName} · Pra Calistung, TK, SD &amp; SMP
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Halo, {userProfile.displayName}!
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {isAdmin &&
              'Anda memegang kendali penuh: tambah & edit program Pra Calistung–SMP, tutor, siswa, absensi harian, penilaian, perkembangan, hingga pembukuan SPP.'}
            {isTutor &&
              'Kelola pendaftaran siswa, catat absensi harian, isi laporan penilaian serta perkembangan anak, dan pantau pembayaran SPP siswa.'}
            {isParent &&
              'Pantau kehadiran anak, hasil penilaian, laporan perkembangan belajar, dan pembukuan SPP secara transparan.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isAdmin && students.length === 0 && (
            <button
              type="button"
              onClick={onSeedSampleData}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Mengisi Data...' : 'Isi Contoh Pra Calistung - SMP'}</span>
            </button>
          )}
          {(isTutor || isAdmin) && (
            <button
              type="button"
              onClick={() => onNavigate('attendance', true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-amber-100 border border-amber-300 hover:bg-amber-200 rounded-xl transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-amber-800" />
              <span>Catat Absensi</span>
            </button>
          )}
          {isParent && adminWaUrl && (
            <a
              href={adminWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat WhatsApp Admin</span>
            </a>
          )}
        </div>
      </div>

      {/* Quick Add Bar for Admin & Tutor ("Semua fitur bisa ditambahkan datanya") */}
      {(isAdmin || isTutor) && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="text-xs font-semibold text-slate-700">
            Tambah Data Cepat (Klik untuk langsung mengisi data baru)
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('programs', true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Program Bimbel</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('tutors', true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Data Tutor</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onNavigate('students', true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Siswa Baru</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('attendance', true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Absensi Siswa</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tutorAttendance', true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Absen Tutor (QR)</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assessments', true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Laporan Nilai</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('progress', true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Perkembangan Siswa</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('spp', true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tagihan SPP</span>
            </button>
          </div>
        </div>
      )}

      {/* Parent: Missing Student Link Helper */}
      {isParent && students.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-2">
          <div className="text-sm font-semibold text-amber-900">
            Data Anak Belum Terhubung ke Email Akun Anda
          </div>
          <p className="text-sm text-amber-800 leading-relaxed">
            Pastikan Admin atau Tutor memasukkan email Google Anda (
            <span className="font-mono font-medium">{userProfile.email}</span>) pada kolom Email Orang Tua di data siswa, serta lengkapi nomor WhatsApp Anda di menu{' '}
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="underline font-semibold"
            >
              Profil &amp; Kontak WA
            </button>
            .
          </p>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate(isParent ? 'overview' : 'students')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-sky-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>{isParent ? 'Anak Terdaftar' : 'Siswa Aktif'}</span>
            <GraduationCap className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {isParent ? students.length : activeStudents}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Total {students.length} data siswa
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-sky-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Tingkat Kehadiran</span>
            <CalendarCheck className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {attendanceRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {hadirCount} hadir dari {attendance.length} catatan
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assessments')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-sky-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Rata-rata Nilai</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {avgScore}
            <span className="text-sm font-normal text-slate-500"> / 100</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {assessments.length} evaluasi · {progressReports.length} perkembangan
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('spp')}
          className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-sky-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>{isParent ? 'Sisa Tagihan SPP' : 'SPP Masuk'}</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {isParent ? formatRupiah(totalSppUnpaid) : formatRupiah(totalSppPaid)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {isParent
              ? `Terbayar ${formatRupiah(totalSppPaid)}`
              : `Belum lunas ${formatRupiah(totalSppUnpaid)}`}
          </div>
        </button>
      </div>

      {/* Admin Quick Structure Cards */}
      {isAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('programs')}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between hover:border-sky-300 transition-colors text-left"
          >
            <div>
              <div className="text-xs text-slate-500">Program (Pra Calistung - SMP)</div>
              <div className="text-lg font-bold text-slate-900 tabular-nums">
                {programs.length} Program
              </div>
            </div>
            <BookOpen className="w-5 h-5 text-sky-600" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tutors')}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between hover:border-sky-300 transition-colors text-left"
          >
            <div>
              <div className="text-xs text-slate-500">Data Tutor Aktif</div>
              <div className="text-lg font-bold text-slate-900 tabular-nums">
                {tutors.filter((t) => t.active).length} Tutor
              </div>
            </div>
            <Users className="w-5 h-5 text-teal-600" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between hover:border-sky-300 transition-colors text-left"
          >
            <div>
              <div className="text-xs text-slate-500">Kelola Akses 3 Peran</div>
              <div className="text-sm font-semibold text-sky-700 mt-0.5">
                Atur Email Tutor &amp; Admin →
              </div>
            </div>
            <TrendingUp className="w-5 h-5 text-amber-600" />
          </button>
        </div>
      )}

      {/* Parent: Children & Assigned Tutor Contact Cards */}
      {isParent && students.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Data Anak &amp; Kontak Tutor Pembimbing
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {students.map((stu) => {
              const waTutor = buildWhatsappLink(
                stu.tutorWhatsapp,
                `Halo ${stu.tutorName}, saya ${userProfile.displayName} (orang tua dari ${stu.name}).`
              );
              return (
                <div
                  key={stu.id}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{stu.name}</div>
                      <div className="text-xs text-slate-600">
                        {stu.gradeLevel} · {stu.programName}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-sky-700">
                      {BILLING_SCHEME_LABELS[stu.billingScheme]} · {formatRupiah(stu.sppAmount)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-600">
                      Tutor: <span className="font-semibold text-slate-900">{stu.tutorName}</span>
                      {stu.tutorWhatsapp && <span> · {stu.tutorWhatsapp}</span>}
                    </div>
                    {waTutor && (
                      <a
                        href={waTutor}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat Tutor</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Activity Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Absensi Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-800"
            >
              Lihat semua →
            </button>
          </div>
          {attendance.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {attendance.slice(0, 5).map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {item.studentName}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {formatDateId(item.date)} · {item.topic || item.programName}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      item.status === 'hadir'
                        ? 'text-emerald-700'
                        : item.status === 'alpa'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {ATTENDANCE_STATUS_LABELS[item.status]}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Belum ada catatan absensi.</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Pembukuan SPP Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('spp')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-800"
            >
              Lihat semua →
            </button>
          </div>
          {sppRecords.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {sppRecords.slice(0, 5).map((rec) => (
                <div key={rec.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {rec.studentName}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {rec.periodLabel} · {BILLING_SCHEME_LABELS[rec.billingScheme]}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(rec.amountDue)}
                    </div>
                    <div
                      className={`text-xs font-medium ${
                        rec.status === 'lunas'
                          ? 'text-emerald-700'
                          : rec.status === 'cicilan'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {SPP_STATUS_LABELS[rec.status]}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Belum ada catatan tagihan SPP.</p>
          )}
        </div>
      </div>
    </div>
  );
}
