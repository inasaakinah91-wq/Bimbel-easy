import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { BILLING_SCHEME_LABELS, formatRupiah } from '../../lib/utils';
import { removeProgram, saveProgram } from '../../services/bimbelService';
import { BillingScheme, FIELD_LIMITS, Program } from '../../types/bimbel';

interface ProgramsViewProps {
  programs: Program[];
  canEdit: boolean;
  autoOpenAdd?: boolean;
  onConsumeAutoOpen?: () => void;
  onRefresh: () => Promise<void>;
}

const JENJANG_OPTIONS = ['Pra Calistung', 'TK', 'SD', 'SMP'] as const;

const emptyForm = {
  name: '',
  level: 'Pra Calistung',
  description: '',
  billingScheme: 'per_bulan' as BillingScheme,
  feeAmount: 250000,
  sessionsCount: 8,
  scheduleSummary: '',
  active: true,
};

export function ProgramsView({
  programs,
  canEdit,
  autoOpenAdd,
  onConsumeAutoOpen,
  onRefresh,
}: ProgramsViewProps) {
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Program | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrorMsg('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenAdd && canEdit) {
      openCreate();
      onConsumeAutoOpen?.();
    }
  }, [autoOpenAdd, canEdit, onConsumeAutoOpen]);

  const filtered = useMemo(() => {
    if (levelFilter === 'all') return programs;
    return programs.filter((p) => p.level.toLowerCase().includes(levelFilter.toLowerCase()));
  }, [programs, levelFilter]);

  const openEdit = (prog: Program) => {
    setEditing(prog);
    setForm({
      name: prog.name,
      level: prog.level,
      description: prog.description,
      billingScheme: prog.billingScheme,
      feeAmount: prog.feeAmount,
      sessionsCount: prog.sessionsCount,
      scheduleSummary: prog.scheduleSummary,
      active: prog.active,
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      setErrorMsg('Nama program minimal 2 karakter.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await saveProgram(form, editing);
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan program.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (prog: Program) => {
    setSaving(true);
    try {
      await removeProgram(prog.id);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Data Program Bimbel</h1>
          <p className="text-sm text-slate-600">
            Kelola program Pra Calistung, TK, SD, dan SMP beserta jadwal dan tarif SPP.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Program</span>
          </button>
        )}
      </div>

      {/* Jenjang Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(['all', ...JENJANG_OPTIONS] as const).map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setLevelFilter(lvl)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              levelFilter === lvl
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lvl === 'all' ? 'Semua Jenjang' : lvl}
          </button>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Program</th>
                  <th className="py-3 px-4">Jenjang</th>
                  <th className="py-3 px-4">Skema SPP</th>
                  <th className="py-3 px-4 text-right">Biaya</th>
                  <th className="py-3 px-4">Jadwal</th>
                  <th className="py-3 px-4">Status</th>
                  {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((prog) => (
                  <tr key={prog.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{prog.name}</div>
                      {prog.description && (
                        <div className="text-xs text-slate-500 line-clamp-1 max-w-md">
                          {prog.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-sky-700 font-medium whitespace-nowrap">
                      {prog.level}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {BILLING_SCHEME_LABELS[prog.billingScheme]} ({prog.sessionsCount}x)
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(prog.feeAmount)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{prog.scheduleSummary || '-'}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          prog.active ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {prog.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(prog)}
                            className="p-1.5 text-slate-500 hover:text-sky-700 rounded"
                            title="Edit program"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(prog)}
                            disabled={saving}
                            className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                            title="Hapus program"
                          >
                            <Trash2 className="w-4 h-4" />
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
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-900">Belum ada program bimbel</div>
          <p className="text-xs text-slate-500">
            Tambahkan program untuk Pra Calistung, TK, SD, atau SMP agar siswa dan biaya SPP dapat dipilih otomatis.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Program Pertama</span>
            </button>
          )}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Program Bimbel' : 'Tambah Program Bimbel'}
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
                  Nama Program
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.programName}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Pra Calistung Ceria / Bimbel SD Reguler"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenjang</label>
                  <input
                    type="text"
                    required
                    list="jenjang-presets"
                    maxLength={FIELD_LIMITS.level}
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: e.target.value })}
                    placeholder="Pra Calistung / TK / SD / SMP"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <datalist id="jenjang-presets">
                    <option value="Pra Calistung" />
                    <option value="TK" />
                    <option value="SD" />
                    <option value="SMP" />
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Skema SPP
                  </label>
                  <select
                    value={form.billingScheme}
                    onChange={(e) =>
                      setForm({ ...form, billingScheme: e.target.value as BillingScheme })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 bg-white"
                  >
                    <option value="per_bulan">Per Bulan</option>
                    <option value="per_pertemuan">Per Pertemuan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nominal Biaya (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.feeAmount}
                    onChange={(e) => setForm({ ...form, feeAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jumlah Pertemuan / Paket
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={form.sessionsCount}
                    onChange={(e) => setForm({ ...form, sessionsCount: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jadwal Belajar
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.scheduleSummary}
                  value={form.scheduleSummary}
                  onChange={(e) => setForm({ ...form, scheduleSummary: e.target.value })}
                  placeholder="Senin & Rabu, 15.00 - 16.30 WIB"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Deskripsi Program
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.description}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                />
                <span>Program aktif dan tampil di katalog</span>
              </label>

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
                  {saving ? 'Menyimpan...' : 'Simpan Program'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
