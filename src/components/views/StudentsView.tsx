import React, { useEffect, useMemo, useState } from 'react';
import { MessageCircle, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { BILLING_SCHEME_LABELS, buildWhatsappLink, formatRupiah } from '../../lib/utils';
import { removeStudent, saveStudent } from '../../services/bimbelService';
import {
  BillingScheme,
  FIELD_LIMITS,
  Program,
  Student,
  StudentStatus,
  Tutor,
  UserAccount,
  WorkspaceTab,
} from '../../types/bimbel';

interface StudentsViewProps {
  students: Student[];
  programs: Program[];
  tutors: Tutor[];
  userProfile: UserAccount;
  autoOpenAdd?: boolean;
  onConsumeAutoOpen?: () => void;
  onNavigate?: (tab: WorkspaceTab, openAdd?: boolean) => void;
  onRefresh: () => Promise<void>;
}

export function StudentsView({
  students,
  programs,
  tutors,
  userProfile,
  autoOpenAdd,
  onConsumeAutoOpen,
  onNavigate,
  onRefresh,
}: StudentsViewProps) {
  const isAdmin = userProfile.role === 'admin';
  const canCreateOrEdit = isAdmin || userProfile.role === 'tutor';

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    name: '',
    gradeLevel: '',
    schoolName: '',
    programId: '',
    tutorId: '',
    parentName: '',
    parentEmail: '',
    parentWhatsapp: '',
    billingScheme: 'per_bulan' as BillingScheme,
    sppAmount: 250000,
    status: 'aktif' as StudentStatus,
    notes: '',
  });

  const openCreate = () => {
    const defaultProg = programs[0];
    const defaultTutor = tutors[0];
    setEditing(null);
    setForm({
      name: '',
      gradeLevel: '',
      schoolName: '',
      programId: defaultProg?.id || '',
      tutorId: defaultTutor?.id || '',
      parentName: '',
      parentEmail: '',
      parentWhatsapp: '',
      billingScheme: defaultProg?.billingScheme || 'per_bulan',
      sppAmount: defaultProg?.feeAmount ?? 250000,
      status: 'aktif',
      notes: '',
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenAdd && canCreateOrEdit) {
      openCreate();
      onConsumeAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAdd, canCreateOrEdit]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.gradeLevel.toLowerCase().includes(q) ||
        s.programName.toLowerCase().includes(q) ||
        s.tutorName.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.parentEmail.toLowerCase().includes(q)
      );
    });
  }, [students, searchTerm, statusFilter]);

  const openEdit = (stu: Student) => {
    setEditing(stu);
    setForm({
      name: stu.name,
      gradeLevel: stu.gradeLevel,
      schoolName: stu.schoolName,
      programId: stu.programId,
      tutorId: stu.tutorId,
      parentName: stu.parentName,
      parentEmail: stu.parentEmail,
      parentWhatsapp: stu.parentWhatsapp,
      billingScheme: stu.billingScheme,
      sppAmount: stu.sppAmount,
      status: stu.status,
      notes: stu.notes,
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleProgramChange = (programId: string) => {
    const prog = programs.find((p) => p.id === programId);
    setForm((prev) => ({
      ...prev,
      programId,
      billingScheme: prog ? prog.billingScheme : prev.billingScheme,
      sppAmount: prog ? prog.feeAmount : prev.sppAmount,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.programId || !form.tutorId) {
      setErrorMsg(
        'Pilih Program Bimbel dan Tutor terlebih dahulu (tambahkan di menu Program / Tutor jika masih kosong).'
      );
      return;
    }
    const selectedProg = programs.find((p) => p.id === form.programId);
    const selectedTutor = tutors.find((t) => t.id === form.tutorId);
    if (!selectedProg || !selectedTutor) {
      setErrorMsg('Program atau Tutor tidak ditemukan.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await saveStudent(
        {
          name: form.name,
          gradeLevel: form.gradeLevel,
          schoolName: form.schoolName,
          programId: selectedProg.id,
          programName: selectedProg.name,
          tutorId: selectedTutor.id,
          tutorName: selectedTutor.name,
          tutorWhatsapp: selectedTutor.whatsapp,
          parentName: form.parentName,
          parentEmail: form.parentEmail,
          parentUid: editing?.parentUid || '',
          parentWhatsapp: form.parentWhatsapp,
          billingScheme: form.billingScheme,
          sppAmount: form.sppAmount,
          status: form.status,
          notes: form.notes,
        },
        userProfile.uid,
        editing
      );
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (stu: Student) => {
    setSaving(true);
    try {
      await removeStudent(stu.id);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Data &amp; Pendaftaran Siswa
          </h1>
          <p className="text-sm text-slate-600">
            Tambahkan siswa Pra Calistung, TK, SD, maupun SMP serta hubungkan dengan email Orang Tua dan nomor WhatsApp.
          </p>
        </div>
        {canCreateOrEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Daftarkan Siswa</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama siswa, jenjang, program, tutor, atau orang tua..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(['all', 'aktif', 'cuti', 'nonaktif'] as const).map((st) => (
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
              {st === 'all' ? 'Semua' : st.charAt(0).toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Siswa &amp; Jenjang</th>
                  <th className="py-3 px-4">Program &amp; Tutor</th>
                  <th className="py-3 px-4">Orang Tua &amp; Email Login</th>
                  <th className="py-3 px-4 text-right">Tarif SPP</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Kontak &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((stu) => {
                  const parentWaUrl = buildWhatsappLink(
                    stu.parentWhatsapp,
                    `Halo ${stu.parentName || 'Bapak/Ibu'}, kami dari Bimble Easy menginfokan perkembangan belajar ${stu.name}.`
                  );
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{stu.name}</div>
                        <div className="text-xs text-slate-500">
                          {stu.gradeLevel}
                          {stu.schoolName ? ` · ${stu.schoolName}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-900 font-medium">{stu.programName}</div>
                        <div className="text-xs text-slate-500">Tutor: {stu.tutorName}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-900">{stu.parentName || '-'}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {stu.parentEmail || 'Belum diisi'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {formatRupiah(stu.sppAmount)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {BILLING_SCHEME_LABELS[stu.billingScheme]}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            stu.status === 'aktif'
                              ? 'text-emerald-700'
                              : stu.status === 'cuti'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {stu.status.charAt(0).toUpperCase() + stu.status.slice(1)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {parentWaUrl && (
                            <a
                              href={parentWaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md"
                              title={`WhatsApp ${stu.parentWhatsapp}`}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WA Ortu</span>
                            </a>
                          )}
                          {canCreateOrEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(stu)}
                              className="p-1.5 text-slate-500 hover:text-sky-700 rounded"
                              title="Edit siswa"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(stu)}
                              disabled={saving}
                              className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                              title="Hapus siswa"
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
          <div className="text-sm font-semibold text-slate-900">Belum ada data siswa</div>
          <p className="text-xs text-slate-500">
            Pastikan Program Bimbel dan Tutor sudah tersedia sebelum mendaftarkan siswa baru.
          </p>
          {canCreateOrEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Daftarkan Siswa Pertama</span>
            </button>
          )}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Data Siswa' : 'Pendaftaran Siswa Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(programs.length === 0 || tutors.length === 0) && isAdmin && onNavigate && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {programs.length === 0 && tutors.length === 0
                    ? 'Program dan Tutor belum ada. Buat dulu agar bisa dipilih.'
                    : programs.length === 0
                    ? 'Program bimbel belum dibuat.'
                    : 'Data tutor belum dibuat.'}
                </span>
                <div className="flex gap-2">
                  {programs.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalOpen(false);
                        onNavigate('programs', true);
                      }}
                      className="underline font-semibold"
                    >
                      + Tambah Program
                    </button>
                  )}
                  {tutors.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalOpen(false);
                        onNavigate('tutors', true);
                      }}
                      className="underline font-semibold"
                    >
                      + Tambah Tutor
                    </button>
                  )}
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap Siswa
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.displayName}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenjang / Kelas
                  </label>
                  <input
                    type="text"
                    required
                    list="grade-presets"
                    maxLength={FIELD_LIMITS.gradeLevel}
                    value={form.gradeLevel}
                    onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })}
                    placeholder="Pra Calistung / TK B / Kelas 5 SD"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <datalist id="grade-presets">
                    <option value="Pra Calistung" />
                    <option value="TK A" />
                    <option value="TK B" />
                    <option value="Kelas 1 SD" />
                    <option value="Kelas 2 SD" />
                    <option value="Kelas 3 SD" />
                    <option value="Kelas 4 SD" />
                    <option value="Kelas 5 SD" />
                    <option value="Kelas 6 SD" />
                    <option value="Kelas 7 SMP" />
                    <option value="Kelas 8 SMP" />
                    <option value="Kelas 9 SMP" />
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Asal Sekolah / PAUD / TK
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.schoolName}
                    value={form.schoolName}
                    onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Siswa
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as StudentStatus })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="cuti">Cuti</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Program Bimbel
                  </label>
                  <select
                    required
                    value={form.programId}
                    onChange={(e) => handleProgramChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="">-- Pilih Program --</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.level})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tutor Pembimbing
                  </label>
                  <select
                    required
                    value={form.tutorId}
                    onChange={(e) => setForm({ ...form, tutorId: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="">-- Pilih Tutor --</option>
                    {tutors.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.subject})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Skema Tagihan SPP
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
                    Nominal SPP (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.sppAmount}
                    onChange={(e) => setForm({ ...form, sppAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-3">
                <div className="text-xs font-semibold text-slate-900">
                  Data Orang Tua / Wali (Menghubungkan Akses Portal Orang Tua)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Orang Tua / Wali
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.displayName}
                      value={form.parentName}
                      onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      No. WhatsApp Orang Tua
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.whatsapp}
                      value={form.parentWhatsapp}
                      onChange={(e) => setForm({ ...form, parentWhatsapp: e.target.value })}
                      placeholder="081234567890"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Google Orang Tua
                  </label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.email}
                    value={form.parentEmail}
                    onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                    placeholder="orangtua@gmail.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Khusus
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.notes}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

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
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
