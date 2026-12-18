import React, { useState } from 'react';
import { Database, Plus, Trash2 } from 'lucide-react';
import { ROLE_LABELS } from '../../lib/utils';
import {
  removeRoleAssignment,
  saveBimbelSettings,
  saveRoleAssignment,
  updateUserRoleByAdmin,
} from '../../services/bimbelService';
import {
  BimbelSettings,
  FIELD_LIMITS,
  RoleAssignment,
  UserAccount,
  UserRole,
} from '../../types/bimbel';

interface SettingsAndAccessViewProps {
  settings: BimbelSettings;
  users: UserAccount[];
  roleAssignments: RoleAssignment[];
  currentAdmin: UserAccount;
  onRefresh: () => Promise<void>;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

export function SettingsAndAccessView({
  settings,
  users,
  roleAssignments,
  currentAdmin,
  onRefresh,
  onSeedSampleData,
  seeding,
}: SettingsAndAccessViewProps) {
  const [bimbelForm, setBimbelForm] = useState({
    bimbelName: settings.bimbelName,
    tagline: settings.tagline,
    city: settings.city,
    address: settings.address,
    adminWhatsapp: settings.adminWhatsapp,
    operatingHours: settings.operatingHours,
    description: settings.description,
  });

  const [assignForm, setAssignForm] = useState({
    email: '',
    role: 'tutor' as UserRole,
    name: '',
    whatsapp: '',
  });

  const [savingSettings, setSavingSettings] = useState(false);
  const [savingAssign, setSavingAssign] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      await saveBimbelSettings(bimbelForm);
      await onRefresh();
      setStatusMessage('Pengaturan profil bimbel berhasil disimpan.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.email.includes('@')) {
      setErrorMessage('Masukkan alamat email Google yang valid.');
      return;
    }
    setSavingAssign(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      await saveRoleAssignment(
        assignForm.email,
        assignForm.role,
        assignForm.name,
        assignForm.whatsapp,
        currentAdmin.uid
      );
      setAssignForm({ email: '', role: 'tutor', name: '', whatsapp: '' });
      await onRefresh();
      setStatusMessage('Penetapan peran email berhasil disimpan.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menetapkan peran.');
    } finally {
      setSavingAssign(false);
    }
  };

  const handleRoleChange = async (user: UserAccount, newRole: UserRole) => {
    if (user.uid === currentAdmin.uid && newRole !== 'admin') {
      setErrorMessage('Anda tidak dapat mencabut peran Admin dari akun Anda sendiri.');
      return;
    }
    setStatusMessage('');
    setErrorMessage('');
    try {
      await updateUserRoleByAdmin(user, newRole);
      await onRefresh();
      setStatusMessage(`Peran ${user.displayName} berhasil diubah menjadi ${ROLE_LABELS[newRole]}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengubah peran pengguna.');
    }
  };

  const handleRemoveAssignment = async (id: string) => {
    try {
      await removeRoleAssignment(id);
      await onRefresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menghapus daftar email.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Pengaturan Bimbel &amp; Hak Akses
          </h1>
          <p className="text-sm text-slate-600">
            Ubah identitas Bimble Easy dan atur akses akun Admin, Tutor, serta Orang Tua.
          </p>
        </div>

        <button
          type="button"
          onClick={onSeedSampleData}
          disabled={seeding}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <Database className="w-4 h-4 text-amber-700" />
          <span>{seeding ? 'Mengisi Contoh...' : 'Isi Contoh Pra Calistung - SMP'}</span>
        </button>
      </div>

      {statusMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Bimbel Settings Form */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
        <h2 className="font-display text-base font-bold text-slate-900">
          Identitas &amp; Kontak Resmi Bimbel
        </h2>
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Bimbel
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.bimbelName}
                value={bimbelForm.bimbelName}
                onChange={(e) => setBimbelForm({ ...bimbelForm, bimbelName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor WhatsApp Resmi Admin
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.whatsapp}
                value={bimbelForm.adminWhatsapp}
                onChange={(e) => setBimbelForm({ ...bimbelForm, adminWhatsapp: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kota</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.city}
                value={bimbelForm.city}
                onChange={(e) => setBimbelForm({ ...bimbelForm, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Operasional
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.operatingHours}
                value={bimbelForm.operatingHours}
                onChange={(e) => setBimbelForm({ ...bimbelForm, operatingHours: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.address}
              value={bimbelForm.address}
              onChange={(e) => setBimbelForm({ ...bimbelForm, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline Singkat</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.tagline}
              value={bimbelForm.tagline}
              onChange={(e) => setBimbelForm({ ...bimbelForm, tagline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Deskripsi Bimbel
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.description}
              value={bimbelForm.description}
              onChange={(e) => setBimbelForm({ ...bimbelForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-xl shadow-xs transition-colors"
            >
              {savingSettings ? 'Menyimpan...' : 'Simpan Identitas Bimbel'}
            </button>
          </div>
        </form>
      </div>

      {/* Pre-Assign Role by Google Email */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Daftarkan Email untuk Peran Tutor / Admin (Sebelum Login)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Pengguna baru yang belum didaftarkan di sini akan otomatis masuk sebagai Orang Tua saat login dengan Google.
          </p>
        </div>

        <form onSubmit={handleCreateAssignment} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="email"
            required
            placeholder="Email Google (contoh: tutor@gmail.com)"
            value={assignForm.email}
            onChange={(e) => setAssignForm({ ...assignForm, email: e.target.value })}
            className="sm:col-span-4 px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <input
            type="text"
            placeholder="Nama Lengkap"
            value={assignForm.name}
            onChange={(e) => setAssignForm({ ...assignForm, name: e.target.value })}
            className="sm:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <input
            type="text"
            placeholder="No. WA"
            value={assignForm.whatsapp}
            onChange={(e) => setAssignForm({ ...assignForm, whatsapp: e.target.value })}
            className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <select
            value={assignForm.role}
            onChange={(e) => setAssignForm({ ...assignForm, role: e.target.value as UserRole })}
            className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="tutor">Tutor</option>
            <option value="admin">Admin</option>
            <option value="parent">Orang Tua</option>
          </select>
          <button
            type="submit"
            disabled={savingAssign}
            className="sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors"
            title="Tambahkan penetapan peran"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        {roleAssignments.length > 0 && (
          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {roleAssignments.map((ra) => (
              <div key={ra.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="font-mono text-slate-900 truncate">{ra.email}</div>
                  <div className="text-xs text-slate-500">
                    {ra.name || 'Tanpa nama'} · {ROLE_LABELS[ra.role]}
                    {ra.whatsapp ? ` · ${ra.whatsapp}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAssignment(ra.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-700 rounded"
                  title="Hapus daftar email"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Registered Users */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-slate-200">
          <h2 className="font-display text-base font-bold text-slate-900">
            Pengguna Terdaftar ({users.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ubah peran akun yang sudah pernah masuk ke portal secara langsung.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-sky-50/50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-4">Email Google</th>
                <th className="py-3 px-4">WhatsApp</th>
                <th className="py-3 px-4">Peran Akses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-sky-50/30">
                  <td className="py-3 px-4 font-medium text-slate-900">{u.displayName}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{u.email}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">
                    {u.whatsapp || '-'}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={u.role}
                      disabled={u.uid === currentAdmin.uid}
                      onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                      className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-xl bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="admin">Admin Pengelola</option>
                      <option value="tutor">Tutor Pengajar</option>
                      <option value="parent">Orang Tua / Wali</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
