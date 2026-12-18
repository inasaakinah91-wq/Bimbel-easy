import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { buildWhatsappLink, ROLE_LABELS } from '../../lib/utils';
import { updateOwnProfile } from '../../services/bimbelService';
import { BimbelSettings, FIELD_LIMITS, Student, UserAccount } from '../../types/bimbel';

interface ProfileViewProps {
  userProfile: UserAccount;
  settings: BimbelSettings;
  students: Student[];
  onProfileUpdated: () => Promise<void>;
}

export function ProfileView({
  userProfile,
  settings,
  students,
  onProfileUpdated,
}: ProfileViewProps) {
  const [form, setForm] = useState({
    displayName: userProfile.displayName,
    whatsapp: userProfile.whatsapp,
    address: userProfile.address,
    occupation: userProfile.occupation,
    notes: userProfile.notes,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.displayName.trim().length < 2) {
      setErrorMsg('Nama lengkap minimal 2 karakter.');
      return;
    }
    setSaving(true);
    setMessage('');
    setErrorMsg('');
    try {
      await updateOwnProfile(userProfile.uid, form);
      await onProfileUpdated();
      setMessage('Profil dan nomor WhatsApp berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  const adminWa = buildWhatsappLink(
    settings.adminWhatsapp,
    `Halo Admin ${settings.bimbelName}, saya ${userProfile.displayName} (${ROLE_LABELS[userProfile.role]}).`
  );

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900">
          {userProfile.role === 'parent' ? 'Profil Orang Tua & Kontak WhatsApp' : 'Profil Saya'}
        </h1>
        <p className="text-sm text-slate-600">
          Lengkapi identitas dan nomor WhatsApp aktif Anda agar Tutor dan Admin mudah menghubungi.
        </p>
      </div>

      {message && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800">
          {message}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 text-xs text-slate-600">
          <div>
            Email Akun: <span className="font-mono text-slate-900">{userProfile.email}</span>
          </div>
          <div className="font-semibold text-sky-700">{ROLE_LABELS[userProfile.role]}</div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.displayName}
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor WhatsApp Aktif
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.whatsapp}
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                placeholder="081234567890"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alamat Domisili
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.address}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {userProfile.role === 'parent' ? 'Pekerjaan / Hubungan Wali' : 'Keterangan Peran'}
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.occupation}
                value={form.occupation}
                onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan Tambahan
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.notes}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-xl shadow-xs transition-colors"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </div>

      {/* Contact Directory for Parent & Tutor */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
        <h2 className="font-display text-base font-bold text-slate-900">
          Kontak WhatsApp Terhubung
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 bg-sky-50/40 border border-sky-100 rounded-xl flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">Admin Bimbel</div>
              <div className="text-sm font-semibold text-slate-900">{settings.bimbelName}</div>
              <div className="text-xs font-mono text-slate-600">{settings.adminWhatsapp}</div>
            </div>
            {adminWa && (
              <a
                href={adminWa}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-xl whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Chat Admin</span>
              </a>
            )}
          </div>

          {userProfile.role === 'parent' &&
            students.map((stu) => {
              const tutorWa = buildWhatsappLink(
                stu.tutorWhatsapp,
                `Halo ${stu.tutorName}, saya ${userProfile.displayName} (orang tua dari ${stu.name}).`
              );
              return (
                <div
                  key={stu.id}
                  className="p-4 bg-sky-50/40 border border-sky-100 rounded-xl flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs text-slate-500">Tutor untuk {stu.name}</div>
                    <div className="text-sm font-semibold text-slate-900">{stu.tutorName}</div>
                    <div className="text-xs font-mono text-slate-600">
                      {stu.tutorWhatsapp || 'Belum ada nomor'}
                    </div>
                  </div>
                  {tutorWa && (
                    <a
                      href={tutorWa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-xl whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Chat Tutor</span>
                    </a>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
