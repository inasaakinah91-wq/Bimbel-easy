import React, { useEffect, useState } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Download, MessageCircle, Pencil, Plus, QrCode, Trash2, X } from 'lucide-react';
import { buildTutorQrValue, buildWhatsappLink } from '../../lib/utils';
import { removeTutor, saveTutor } from '../../services/bimbelService';
import { FIELD_LIMITS, Tutor, UserAccount } from '../../types/bimbel';

interface TutorsViewProps {
  tutors: Tutor[];
  userProfile: UserAccount;
  autoOpenAdd?: boolean;
  onConsumeAutoOpen?: () => void;
  onRefresh: () => Promise<void>;
}

const emptyTutorForm = {
  name: '',
  subject: '',
  whatsapp: '',
  email: '',
  schedule: '',
  bio: '',
  active: true,
  userId: '',
};

export function TutorsView({
  tutors,
  userProfile,
  autoOpenAdd,
  onConsumeAutoOpen,
  onRefresh,
}: TutorsViewProps) {
  const isAdmin = userProfile.role === 'admin';
  const [modalOpen, setModalOpen] = useState(false);
  const [qrTutor, setQrTutor] = useState<Tutor | null>(null);
  const [editing, setEditing] = useState<Tutor | null>(null);
  const [form, setForm] = useState(emptyTutorForm);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleDownloadQrPng = (tutor: Tutor) => {
    const canvas = document.getElementById(`tutorsview-qr-${tutor.id}`) as HTMLCanvasElement | null;
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `qr-tutor-${tutor.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyTutorForm);
    setErrorMsg('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenAdd && isAdmin) {
      openCreate();
      onConsumeAutoOpen?.();
    }
  }, [autoOpenAdd, isAdmin, onConsumeAutoOpen]);

  const canEditTutor = (t: Tutor) =>
    isAdmin ||
    (userProfile.role === 'tutor' &&
      (t.userId === userProfile.uid ||
        t.email.toLowerCase() === userProfile.email.toLowerCase()));

  const openEdit = (t: Tutor) => {
    setEditing(t);
    setForm({
      name: t.name,
      subject: t.subject,
      whatsapp: t.whatsapp,
      email: t.email,
      schedule: t.schedule,
      bio: t.bio,
      active: t.active,
      userId: t.userId,
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      setErrorMsg('Nama tutor minimal 2 karakter.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await saveTutor(form, userProfile.uid, isAdmin, editing);
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data tutor.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: Tutor) => {
    setSaving(true);
    try {
      await removeTutor(t.id);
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
            Data Tutor &amp; Kontak WhatsApp
          </h1>
          <p className="text-sm text-slate-600">
            Kelola identitas pengajar, bidang mapel (Pra Calistung, TK, SD, SMP), jadwal, email login, dan nomor WhatsApp aktif.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Tutor</span>
          </button>
        )}
      </div>

      {tutors.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {tutors.map((t) => {
            const waUrl = buildWhatsappLink(
              t.whatsapp,
              `Halo ${t.name}, saya ${userProfile.displayName} dari Bimble Easy.`
            );
            return (
              <div
                key={t.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-sky-700">{t.subject}</span>
                    <span className={t.active ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                      {t.active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900">{t.name}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{t.bio || '-'}</p>
                  <div className="pt-2 space-y-1 text-xs text-slate-600">
                    <div>
                      Jadwal: <span className="text-slate-800">{t.schedule || '-'}</span>
                    </div>
                    <div>
                      WhatsApp: <span className="font-mono text-slate-900">{t.whatsapp || '-'}</span>
                    </div>
                    {isAdmin && t.email && (
                      <div>
                        Email Login: <span className="font-mono text-slate-700">{t.email}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat WA</span>
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">Belum ada no. WA</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setQrTutor(t)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg"
                      title="Lihat Kartu QR Absensi"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Kartu QR</span>
                    </button>
                  </div>

                  {canEditTutor(t) && (
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="p-1.5 text-slate-500 hover:text-sky-700 rounded"
                        title="Edit tutor"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(t)}
                          disabled={saving}
                          className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                          title="Hapus tutor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-900">Belum ada data tutor</div>
          <p className="text-xs text-slate-500">
            Admin dapat menambahkan data tutor beserta email Google-nya agar otomatis mendapat akses Tutor saat login.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Tutor Pertama</span>
            </button>
          )}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Data Tutor' : 'Tambah Data Tutor'}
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Tutor
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.displayName}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Ibu Maya Lestari, S.Pd."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bidang / Jenjang
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.subject}
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="Pra Calistung & TK / Matematika SD"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.whatsapp}
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="081234567890"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              {isAdmin && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Akun Google Tutor (untuk akses peran Tutor)
                  </label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.email}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="tutor@gmail.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Jika diisi, saat tutor login memakai email Google ini, perannya otomatis menjadi Tutor.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jadwal Mengajar
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.scheduleSummary}
                  value={form.schedule}
                  onChange={(e) => setForm({ ...form, schedule: e.target.value })}
                  placeholder="Senin, Rabu, Jumat (14.00 - 18.00)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Profil Singkat / Bio
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.bio}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              {isAdmin && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                  />
                  <span>Tutor aktif mengajar</span>
                </label>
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
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data Tutor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrTutor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Kartu QR Absensi Tutor
              </h2>
              <button
                type="button"
                onClick={() => setQrTutor(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="inline-block p-4 bg-white border border-sky-200 rounded-xl">
              <QRCodeSVG
                value={buildTutorQrValue(qrTutor.id)}
                size={180}
                level="M"
                includeMargin
              />
              <div className="hidden">
                <QRCodeCanvas
                  id={`tutorsview-qr-${qrTutor.id}`}
                  value={buildTutorQrValue(qrTutor.id)}
                  size={320}
                  level="M"
                  includeMargin
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-base font-bold text-slate-900">{qrTutor.name}</div>
              <div className="text-xs font-semibold text-sky-700">{qrTutor.subject}</div>
              <div className="text-[11px] font-mono text-slate-400 break-all">
                {buildTutorQrValue(qrTutor.id)}
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleDownloadQrPng(qrTutor)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
              >
                <Download className="w-4 h-4" />
                <span>Unduh QR (PNG)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
