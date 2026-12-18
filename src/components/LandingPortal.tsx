import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  GraduationCap,
  MessageCircle,
  ShieldCheck,
  Smile,
  Users,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_BIMBEL_SETTINGS,
  fetchBimbelSettings,
  fetchPrograms,
  fetchTutorCards,
} from '../services/bimbelService';
import { BILLING_SCHEME_LABELS, buildWhatsappLink, formatRupiah } from '../lib/utils';
import { BimbelSettings, Program, TutorCard } from '../types/bimbel';

interface LandingPortalProps {
  onSignIn: () => Promise<void>;
  authError: string | null;
}

const JENJANG_CARDS = [
  {
    level: 'Pra Calistung',
    age: 'Usia 3,5 - 5 Tahun',
    desc: 'Pengenalan huruf, angka, warna, bentuk, dan motorik halus lewat aktivitas bermain yang seru.',
    accent: 'bg-amber-50 border-amber-200',
    iconColor: 'text-amber-600',
    icon: Smile,
  },
  {
    level: 'TK (A & B)',
    age: 'Usia 5 - 6 Tahun',
    desc: 'Membaca lancar metode fonik, menulis rapi, dan berhitung dasar siap masuk sekolah dasar.',
    accent: 'bg-sky-50 border-sky-200',
    iconColor: 'text-sky-600',
    icon: Compass,
  },
  {
    level: 'SD (Kelas 1 - 6)',
    age: 'Tematik & Mapel Utama',
    desc: 'Pendampingan PR sekolah, Matematika, IPA, dan Bahasa Indonesia agar anak makin percaya diri.',
    accent: 'bg-teal-50 border-teal-200',
    iconColor: 'text-teal-600',
    icon: BookOpen,
  },
  {
    level: 'SMP (Kelas 7 - 9)',
    age: 'Reguler & Intensif',
    desc: 'Penguatan aljabar, geometri, IPA terpadu, Bahasa Inggris, serta persiapan ujian sekolah.',
    accent: 'bg-indigo-50 border-indigo-200',
    iconColor: 'text-indigo-600',
    icon: GraduationCap,
  },
];

export function LandingPortal({ onSignIn, authError }: LandingPortalProps) {
  const [settings, setSettings] = useState<BimbelSettings>(DEFAULT_BIMBEL_SETTINGS);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [tutorCards, setTutorCards] = useState<TutorCard[]>([]);
  const [signingIn, setSigningIn] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadPublicData() {
      try {
        const [s, p, t] = await Promise.all([
          fetchBimbelSettings(),
          fetchPrograms(),
          fetchTutorCards(),
        ]);
        if (!active) return;
        setSettings(s);
        setPrograms(p.filter((item) => item.active));
        setTutorCards(t.filter((item) => item.active));
      } catch {
        // Fallback silently to default showcase values
      }
    }
    loadPublicData();
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  const adminWaUrl = buildWhatsappLink(
    settings.adminWhatsapp,
    `Halo Admin ${settings.bimbelName}, saya ingin bertanya mengenai program Pra Calistung, TK, SD, atau SMP.`
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 exact zones */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="font-display text-xl font-bold tracking-tight text-sky-700 whitespace-nowrap shrink-0"
          >
            {settings.bimbelName}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#jenjang"
              className="hover:text-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              Jenjang
            </a>
            <a
              href="#program"
              className="hover:text-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              Program
            </a>
            <a
              href="#peran"
              className="hover:text-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              Alur Peran
            </a>
            <a
              href="#tutor"
              className="hover:text-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              Tutor
            </a>
            <a
              href="#kontak"
              className="hover:text-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              Kontak
            </a>
          </nav>

          <button
            type="button"
            onClick={handleLogin}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {signingIn ? 'Memproses...' : 'Masuk Portal'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Cheerful Hero Section */}
        <section
          id="beranda"
          className="bg-gradient-to-b from-sky-50/80 via-amber-50/30 to-slate-50 border-b border-slate-200"
        >
          <div className="max-w-7xl mx-auto px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                <div className="text-xs font-semibold tracking-wide text-sky-700">
                  Pra Calistung · TK · SD · SMP · {settings.city}
                </div>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
                  Belajar Ceria, Mudah Dipahami, dan Terpantau Lengkap Bersama {settings.bimbelName}.
                </h1>

                <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                  {settings.tagline} {settings.description}
                </p>

                {authError && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
                    {authError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={handleLogin}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{signingIn ? 'Membuka Login Google...' : 'Masuk dengan Akun Google'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {adminWaUrl && (
                    <a
                      href={adminWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-amber-100/80 border border-amber-300 hover:bg-amber-200/80 rounded-xl transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4 text-amber-800" />
                      <span>Tanya Admin (WhatsApp)</span>
                    </a>
                  )}
                </div>

                <p className="text-xs text-slate-500">
                  Satu pintu login aman untuk Admin, Tutor Pengajar, dan Orang Tua / Wali Siswa.
                </p>
              </div>

              <div className="lg:col-span-5">
                <div className="h-full min-h-[290px] rounded-2xl overflow-hidden border border-sky-200 bg-white">
                  {!imgFailed ? (
                    <img
                      src="/src/assets/images/bimble_easy_cheerful_1797316304098.jpg"
                      alt="Suasana belajar ceria di Bimble Easy bersama tutor dan siswa"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[290px] flex flex-col items-center justify-center p-8 bg-sky-50 text-slate-700 text-center space-y-2">
                      <Smile className="w-9 h-9 text-sky-600" />
                      <div className="font-display text-lg font-bold text-slate-900">
                        {settings.bimbelName}
                      </div>
                      <div className="text-xs">{settings.operatingHours}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 4 Jenjang Strip: Pra Calistung, TK, SD, SMP */}
            <div id="jenjang" className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {JENJANG_CARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.level}
                    className={`${item.accent} border rounded-xl p-5 space-y-2`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">{item.age}</span>
                      <Icon className={`w-5 h-5 ${item.iconColor}`} />
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      {item.level}
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Programs Section */}
        <section id="program" className="bg-white py-14">
          <div className="max-w-7xl mx-auto px-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Program &amp; Biaya SPP {settings.bimbelName}
                </h2>
                <p className="text-sm text-slate-600">
                  Semua program Pra Calistung, TK, SD, dan SMP dapat ditambah serta diedit langsung oleh Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogin}
                className="text-sm font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 text-left"
              >
                Kelola &amp; tambah program di portal →
              </button>
            </div>

            {programs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {programs.map((prog) => (
                  <div
                    key={prog.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-sky-700">
                        <span>{prog.level}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="text-slate-500 font-normal">
                          {BILLING_SCHEME_LABELS[prog.billingScheme]}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{prog.name}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{prog.description}</p>
                    </div>

                    <div className="pt-3 border-t border-slate-200">
                      <div className="text-base font-bold text-slate-900 tabular-nums">
                        {formatRupiah(prog.feeAmount)}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {prog.sessionsCount} pertemuan · {prog.scheduleSummary || 'Jadwal fleksibel'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-slate-700">
                  Belum ada program yang dipublikasikan. Admin dapat masuk ke portal untuk menambahkan program Pra Calistung, TK, SD, dan SMP.
                </div>
                <button
                  type="button"
                  onClick={handleLogin}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg whitespace-nowrap shrink-0"
                >
                  Masuk sebagai Admin
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 3-Role Overview */}
        <section id="peran" className="bg-slate-50 border-t border-slate-200 py-14">
          <div className="max-w-7xl mx-auto px-6 space-y-6">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                3 Peran Terhubung dalam Satu Portal
              </h2>
              <p className="text-sm text-slate-600">
                Hak akses dipisahkan secara aman untuk Admin, Tutor Pengajar, dan Orang Tua.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <ShieldCheck className="w-5 h-5 text-sky-600" />
                <h3 className="text-sm font-bold text-slate-900">1. Peran Admin</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Kendali penuh menambah dan mengedit program bimbel, data tutor, siswa, absensi, nilai, pembukuan SPP, dan hak akses pengguna.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <BookOpen className="w-5 h-5 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-900">2. Peran Tutor</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pendaftaran siswa, absensi harian, laporan penilaian, catatan perkembangan anak, serta pencatatan SPP per pertemuan atau per bulan.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <Users className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">3. Peran Orang Tua</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Isi profil &amp; nomor WhatsApp, pantau kehadiran, nilai, perkembangan belajar anak, serta cek riwayat pembayaran SPP.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <Wallet className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">SPP &amp; Chat WhatsApp</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Tagihan per bulan atau per pertemuan yang transparan beserta tombol chat WhatsApp langsung ke Tutor &amp; Admin.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Tutors Showcase Section */}
        <section id="tutor" className="bg-white py-14 border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-6 space-y-6">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Tim Tutor {settings.bimbelName}
              </h2>
              <p className="text-sm text-slate-600">
                Kontak WhatsApp langsung setiap tutor tersedia di dalam portal setelah login.
              </p>
            </div>

            {tutorCards.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {tutorCards.map((tutor) => (
                  <div
                    key={tutor.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2"
                  >
                    <div className="text-xs text-sky-700 font-semibold">{tutor.subject}</div>
                    <h3 className="text-base font-bold text-slate-900">{tutor.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{tutor.bio}</p>
                    {tutor.schedule && (
                      <div className="pt-2 text-xs text-slate-500">Jadwal: {tutor.schedule}</div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-slate-700">
                  Daftar pengajar akan tampil otomatis di bagian ini setelah Admin login dan menambahkan data di menu <span className="font-semibold text-slate-900">Tutor</span> (atau klik <span className="font-semibold text-slate-900">Isi Contoh Pra Calistung - SMP</span>).
                </div>
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={signingIn}
                  className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
                >
                  Masuk untuk Tambah Tutor
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer / Contact */}
      <footer id="kontak" className="bg-slate-50 border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-display text-base font-bold text-sky-700">
              {settings.bimbelName}
            </div>
            <div className="text-sm text-slate-600">
              {settings.address} · {settings.city}
            </div>
            <div className="text-xs text-slate-500">{settings.operatingHours}</div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {adminWaUrl && (
              <a
                href={adminWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>WhatsApp Admin ({settings.adminWhatsapp})</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleLogin}
              className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Masuk Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
