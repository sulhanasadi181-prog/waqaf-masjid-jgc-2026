import { useEffect, useState, useCallback, type FormEvent } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  FileText,
  History,
  Image as ImageIcon,
  LogOut,
  Plus,
  Printer,
  Receipt,
  Settings,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminFetch, clearAdminToken, setAdminToken } from '../lib/adminAuth.ts';
import {
  GALLERY_CATEGORIES,
  MEDIA_TYPE_LABELS,
  formatDateId,
  formatMonthId,
  formatRupiah,
} from '../lib/constants.ts';
import type {
  AdminDashboardResponse,
  AdminDonation,
  AdminExpense,
  AuditLogItem,
  DonationPackage,
  MonthlyReport,
  ProgressMedia,
  ProgressUpdate,
} from '../types/app.ts';
import { DonationsTab, ExpensesTab } from '../components/AdminTransactionsTab.tsx';
import { AdminAccountsTab, type AdminAccountRow } from '../components/AdminAccountsTab.tsx';
import { QrisCanvas } from '../components/QrisCanvas.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';

type AdminTab =
  | 'dashboard'
  | 'donations'
  | 'expenses'
  | 'progress'
  | 'reports'
  | 'admins'
  | 'settings'
  | 'audit';

interface ActiveAdmin {
  id: number;
  email: string;
  name: string;
  role: string;
}

interface Props {
  packages: DonationPackage[];
  onNavigatePublic: () => void;
  onPublicDataChanged: () => void;
}

const LOGO_URL = '/assets/aistudio/Logo_Masjid_JGC-color_ca063286.png';
const todayIso = () => new Date().toISOString().slice(0, 10);

export function AdminPage({ packages, onNavigatePublic, onPublicDataChanged }: Props) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [activeAdmin, setActiveAdmin] = useState<ActiveAdmin | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Login / First-run setup form fields
  const [loginEmail, setLoginEmail] = useState('sulhanasadi181@gmail.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [setupName, setSetupName] = useState("Admin Utama Masjid JGC");
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [donations, setDonations] = useState<AdminDonation[]>([]);
  const [expenses, setExpenses] = useState<AdminExpense[]>([]);
  const [progressUpdates, setProgressUpdates] = useState<ProgressUpdate[]>([]);
  const [progressMedia, setProgressMedia] = useState<ProgressMedia[]>([]);
  const [monthlyReports, setMonthlyReports] = useState<MonthlyReport[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [proofPreview, setProofPreview] = useState<{ url: string; fileName: string; isPdf: boolean } | null>(null);

  const [progTitle, setProgTitle] = useState('');
  const [progPhase, setProgPhase] = useState('');
  const [progCat, setProgCat] = useState('dokumentasi');
  const [progPct, setProgPct] = useState('0');
  const [progSummary, setProgSummary] = useState('');
  const [progDate, setProgDate] = useState(todayIso());

  const [mediaCat, setMediaCat] = useState('paviliun_putra');
  const [mediaType, setMediaType] = useState<'before' | 'after' | 'progress'>('progress');
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaPath, setMediaPath] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [repPeriod, setRepPeriod] = useState('2027-02');
  const [repTitle, setRepTitle] = useState('');
  const [repIncome, setRepIncome] = useState('0');
  const [repExpense, setRepExpense] = useState('0');
  const [repSummary, setRepSummary] = useState('');
  const [repPath, setRepPath] = useState('');
  const [repPublished, setRepPublished] = useState(true);
  const [uploadingReport, setUploadingReport] = useState(false);

  const [merchantName, setMerchantName] = useState('Yayasan Amaliah Warga JGC');
  const [nmid, setNmid] = useState('');
  const [qrisImagePath, setQrisImagePath] = useState('');
  const [bankInfo, setBankInfo] = useState('');
  const [uploadingQris, setUploadingQris] = useState(false);

  const showMessage = useCallback((msg: { type: 'success' | 'error'; text: string }) => {
    setBanner(msg);
  }, []);

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [dashRes, donRes, expRes, progRes, repRes, adminsRes, audRes] = await Promise.all([
        adminFetch('/api/admin/dashboard'),
        adminFetch('/api/admin/donations'),
        adminFetch('/api/admin/expenses'),
        adminFetch('/api/admin/progress'),
        adminFetch('/api/admin/monthly-reports'),
        adminFetch('/api/admin/admins'),
        adminFetch('/api/admin/audit-logs'),
      ]);

      const responses = [dashRes, donRes, expRes, progRes, repRes, adminsRes, audRes];
      const unauthorized = responses.find((r) => r.status === 401);
      if (unauthorized) {
        const errJson = await unauthorized.json().catch(() => ({}));
        clearAdminToken();
        setActiveAdmin(null);
        throw new Error(errJson.error || 'Sesi berakhir. Silakan masuk kembali.');
      }

      if (!dashRes.ok) {
        const errJson = await dashRes.json().catch(() => ({}));
        throw new Error(errJson.error || 'Gagal memuat data admin.');
      }

      const [dashJson, donJson, expJson, progJson, repJson, adminsJson, audJson] = await Promise.all([
        dashRes.json(),
        donRes.json(),
        expRes.json(),
        progRes.json(),
        repRes.json(),
        adminsRes.json(),
        audRes.json(),
      ]);

      setDashboard(dashJson);
      setDonations(donJson.items || []);
      setExpenses(expJson.items || []);
      setProgressUpdates(progJson.updates || []);
      setProgressMedia(progJson.media || []);
      setMonthlyReports(repJson.items || []);
      setAdminAccounts(adminsJson.items || []);
      setAuditLogs(audJson.items || []);

      const s = dashJson.settings || {};
      setMerchantName(s['qris_merchant_name'] || 'Yayasan Amaliah Warga JGC');
      setNmid(s['qris_nmid'] || '');
      setQrisImagePath(s['qris_image_path'] || '');
      setBankInfo(s['bank_transfer_info'] || '');

      onPublicDataChanged();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal memuat data admin.');
    } finally {
      setLoadingData(false);
    }
  }, [onPublicDataChanged]);

  const checkAuthStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const [statusRes, meRes] = await Promise.all([
        fetch('/api/admin/auth/status', { credentials: 'include' }),
        fetch('/api/admin/me', { credentials: 'include' }),
      ]);
      const statusJson = await statusRes.json().catch(() => ({}));
      if (statusRes.ok) {
        setNeedsBootstrap(Boolean(statusJson.needsBootstrap));
        if (statusJson.initialEmailHint) setLoginEmail(statusJson.initialEmailHint);
      }
      if (meRes.ok) {
        const meJson = await meRes.json().catch(() => ({}));
        if (meJson.admin) {
          setActiveAdmin(meJson.admin);
          await loadAllAdminData();
        }
      }
    } catch {
      setAuthError('Gagal terhubung ke server autentikasi.');
    } finally {
      setStatusLoading(false);
    }
  }, [loadAllAdminData]);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingAuth(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim().toLowerCase(),
          password: loginPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Email atau password salah.');
      setAdminToken(json.token || null);
      setActiveAdmin(json.admin);
      setLoginPassword('');
      await loadAllAdminData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    if (loginPassword.length < 8) {
      setAuthError('Password minimal 8 karakter.');
      return;
    }
    if (loginPassword !== setupConfirmPassword) {
      setAuthError('Konfirmasi password tidak cocok.');
      return;
    }
    setSubmittingAuth(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/auth/bootstrap', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim().toLowerCase(),
          displayName: setupName.trim(),
          password: loginPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan akun admin awal.');
      setAdminToken(json.token || null);
      setActiveAdmin(json.admin);
      setNeedsBootstrap(false);
      setLoginPassword('');
      setSetupConfirmPassword('');
      await loadAllAdminData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup admin gagal.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Tetap bersihkan state lokal bila jaringan sedang bermasalah
    }
    clearAdminToken();
    setActiveAdmin(null);
    setDashboard(null);
    setBanner(null);
    setAuthError(null);
    await checkAuthStatus();
  };

  const handleExportCsv = async (type: 'donations' | 'expenses') => {
    try {
      const res = await adminFetch(`/api/admin/export/${type}`);
      if (!res.ok) throw new Error('Gagal mengunduh CSV.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `masjid-jgc-${type}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showMessage({
        type: 'success',
        text: `File CSV ${type === 'donations' ? 'pemasukan' : 'pengeluaran'} berhasil diunduh.`,
      });
    } catch (err) {
      showMessage({ type: 'error', text: err instanceof Error ? err.message : 'Ekspor CSV gagal.' });
    }
  };

  const handlePreviewProof = async (fileName: string) => {
    try {
      const res = await adminFetch(`/api/admin/files/private/${encodeURIComponent(fileName)}`);
      if (!res.ok) throw new Error('Bukti file tidak ditemukan atau akses ditolak.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setProofPreview({
        url,
        fileName,
        isPdf: blob.type === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf'),
      });
    } catch (err) {
      showMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal membuka bukti.' });
    }
  };

  const handleCreateProgress = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch('/api/admin/progress-updates', {
        method: 'POST',
        body: JSON.stringify({
          title: progTitle.trim(),
          phaseLabel: progPhase.trim(),
          category: progCat,
          completionPct: Math.max(0, Math.min(100, Number(progPct) || 0)),
          summary: progSummary.trim(),
          publishedAt: progDate,
          isPublished: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan update progres.');
      setProgTitle('');
      setProgPhase('');
      setProgSummary('');
      showMessage({ type: 'success', text: 'Update progres konstruksi dipublikasikan.' });
      await loadAllAdminData();
    } catch (err) {
      showMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    }
  };

  const handleUploadPublicImage = async (file: File | undefined, target: 'media' | 'qris') => {
    if (!file) return;
    if (target === 'media') setUploadingMedia(true);
    else setUploadingQris(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await adminFetch('/api/admin/upload/public-image', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload gambar gagal.');
      if (target === 'media') {
        setMediaPath(json.mediaPath);
        showMessage({ type: 'success', text: 'Foto galeri terunggah. Lengkapi caption lalu simpan.' });
      } else {
        setQrisImagePath(json.mediaPath);
        await adminFetch('/api/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({ key: 'qris_image_path', value: json.mediaPath }),
        });
        showMessage({ type: 'success', text: 'Gambar QRIS resmi berhasil diperbarui.' });
        await loadAllAdminData();
      }
    } catch (err) {
      showMessage({ type: 'error', text: err instanceof Error ? err.message : 'Upload gagal.' });
    } finally {
      if (target === 'media') setUploadingMedia(false);
      else setUploadingQris(false);
    }
  };

  const handleCreateMedia = async (e: FormEvent) => {
    e.preventDefault();
    if (!mediaPath) {
      showMessage({ type: 'error', text: 'Unggah file foto terlebih dahulu.' });
      return;
    }
    try {
      const res = await adminFetch('/api/admin/progress-media', {
        method: 'POST',
        body: JSON.stringify({
          category: mediaCat,
          mediaType,
          mediaPath,
          caption: mediaCaption.trim(),
          sortOrder: progressMedia.length + 1,
          isPublished: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan foto galeri.');
      setMediaPath('');
      setMediaCaption('');
      showMessage({ type: 'success', text: 'Foto ditambahkan ke galeri publik.' });
      await loadAllAdminData();
    } catch (err) {
      showMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyimpan foto.' });
    }
  };

  const handleUploadReport = async (file: File | undefined) => {
    if (!file) return;
    setUploadingReport(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await adminFetch('/api/admin/upload/public-report', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload file laporan gagal.');
      setRepPath(json.reportPath);
      showMessage({ type: 'success', text: 'Dokumen laporan terunggah.' });
    } catch (err) {
      showMessage({ type: 'error', text: err instanceof Error ? err.message : 'Upload gagal.' });
    } finally {
      setUploadingReport(false);
    }
  };

  const handleSaveReport = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch('/api/admin/monthly-reports', {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: repPeriod,
          title: repTitle.trim(),
          totalIncomeIdr: Math.max(0, Number(repIncome) || 0),
          totalExpenseIdr: Math.max(0, Number(repExpense) || 0),
          summary: repSummary.trim() || null,
          reportPath: repPath || null,
          publishedAt: todayIso(),
          isPublished: repPublished,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan laporan.');
      setRepTitle('');
      setRepSummary('');
      setRepPath('');
      showMessage({ type: 'success', text: 'Laporan bulanan disimpan.' });
      await loadAllAdminData();
    } catch (err) {
      showMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyimpan laporan.' });
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await Promise.all([
        adminFetch('/api/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({ key: 'qris_merchant_name', value: merchantName.trim() }),
        }),
        adminFetch('/api/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({ key: 'qris_nmid', value: nmid.trim() }),
        }),
        adminFetch('/api/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({ key: 'bank_transfer_info', value: bankInfo.trim() }),
        }),
      ]);
      showMessage({ type: 'success', text: 'Pengaturan kanal QRIS & rekening diperbarui.' });
      await loadAllAdminData();
    } catch (err) {
      showMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.' });
    }
  };

  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center p-6 text-sm text-[#505A53]">
        Memuat portal admin...
      </div>
    );
  }

  // Standalone Email/Password Login OR First-Run Admin Claim Form
  if (!activeAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-[#E4DFD4] bg-white overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-[#076E36] via-[#F4A620] to-[#107CF2]" />
          <div className="p-7 sm:p-8">
            <button
              type="button"
              onClick={onNavigatePublic}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#505A53] hover:text-[#076E36] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Halaman Publik</span>
            </button>

            <div className="mt-6 flex items-center gap-3">
              <img
                src={LOGO_URL}
                alt="Logo Masjid JGC"
                className="h-11 w-auto object-contain shrink-0"
              />
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#152019]">
                  {needsBootstrap ? 'Atur Akun Admin Utama' : 'Login CMS Admin'}
                </h1>
                <p className="text-xs text-[#505A53]">Masjid JGC · Jakarta Garden City</p>
              </div>
            </div>

            <p className="mt-4 text-xs sm:text-sm text-[#505A53] leading-relaxed">
              {needsBootstrap
                ? 'Langkah pertama: buat password untuk akun admin utama. Setelah tersimpan, form setup ini otomatis terkunci dan admin lain dapat ditambahkan dari menu Akun Admin.'
                : 'Masuk menggunakan email dan password admin yang terdaftar pada sistem CMS Masjid JGC.'}
            </p>

            {authError ? (
              <div className="mt-4 p-3 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] text-xs text-[#B42318] leading-relaxed">
                {authError}
              </div>
            ) : null}

            {needsBootstrap ? (
              <form onSubmit={handleBootstrap} className="mt-5 space-y-3.5 text-sm">
                <label className="block">
                  <span className="text-xs font-medium text-[#505A53]">Nama Tampilan Admin</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#505A53]">Email Admin Utama</span>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#505A53]">Password Baru (min. 8 karakter)</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#505A53]">Ulangi Password</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={setupConfirmPassword}
                    onChange={(e) => setSetupConfirmPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="w-full py-3 rounded-lg bg-[#076E36] text-white text-sm font-medium hover:bg-[#055228] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submittingAuth ? 'Menyimpan...' : 'Simpan & Masuk ke CMS'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="mt-5 space-y-3.5 text-sm">
                <label className="block">
                  <span className="text-xs font-medium text-[#505A53]">Email Admin</span>
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#505A53]">Password</span>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="w-full py-3 rounded-lg bg-[#076E36] text-white text-sm font-medium hover:bg-[#055228] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submittingAuth ? 'Memeriksa...' : 'Masuk ke CMS Admin'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ key: AdminTab; label: string; icon: typeof BarChart3 }> = [
    { key: 'dashboard', label: 'Ringkasan', icon: BarChart3 },
    { key: 'donations', label: 'Pemasukan Amal', icon: Wallet },
    { key: 'expenses', label: 'Pengeluaran RAB', icon: Receipt },
    { key: 'progress', label: 'Progres & Galeri', icon: ImageIcon },
    { key: 'reports', label: 'Laporan Bulanan', icon: FileText },
    { key: 'admins', label: 'Akun Admin', icon: Users },
    { key: 'settings', label: 'QRIS & Skema DB', icon: Settings },
    { key: 'audit', label: 'Audit Log', icon: History },
  ];

  const kpis = dashboard?.kpis;

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="no-print w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#E4DFD4] bg-white flex flex-col">
        <div className="h-[3px] w-full flex" aria-hidden="true">
          <span className="h-full flex-[5] bg-[#076E36]" />
          <span className="h-full flex-[2] bg-[#F4A620]" />
          <span className="h-full flex-[3] bg-[#107CF2]" />
        </div>
        <div className="p-5 border-b border-[#E4DFD4] flex items-center justify-between lg:flex-col lg:items-start lg:gap-1">
          <div className="flex items-center gap-2.5">
            <img
              src={LOGO_URL}
              alt="Logo Masjid JGC"
              className="h-8 w-auto object-contain shrink-0"
            />
            <div>
              <p className="font-display text-lg font-semibold text-[#152019] leading-tight">Masjid JGC</p>
              <p className="text-[11px] text-[#505A53]">CMS Internal · Admin</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigatePublic}
            className="lg:hidden text-xs font-medium text-[#076E36] underline cursor-pointer"
          >
            Publik
          </button>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#076E36] text-white'
                    : 'text-[#505A53] hover:bg-[#F2EFE7] hover:text-[#152019]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto p-4 border-t border-[#E4DFD4] space-y-2.5 text-xs">
          <p className="text-[#152019] font-medium truncate">{activeAdmin.name}</p>
          <p className="text-[#505A53] truncate" title={activeAdmin.email}>
            {activeAdmin.email}
          </p>
          <button
            type="button"
            onClick={onNavigatePublic}
            className="w-full py-2 px-3 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] text-[#152019] font-medium hover:bg-[#F2EFE7] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Lihat Halaman Publik</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-lg text-[#B42318] hover:bg-[#FEE4E2] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {banner ? (
          <div
            className={`no-print p-3.5 rounded-lg border text-sm flex items-center justify-between gap-4 ${
              banner.type === 'success'
                ? 'border-[#076E36]/30 bg-[#E7F3EC] text-[#076E36]'
                : 'border-[#B42318]/30 bg-[#FEF3F2] text-[#B42318]'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {tab === 'dashboard' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#152019]">
                  Dashboard Keuangan &amp; Transparansi
                </h1>
                <p className="mt-1 text-xs text-[#505A53]">
                  Ringkasan real-time PostgreSQL untuk Ta&apos;mir Masjid JGC &amp; Yayasan Amaliah Warga JGC.
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E4DFD4] bg-white text-xs font-medium text-[#152019] hover:bg-[#F2EFE7] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Rekap</span>
              </button>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-5 rounded-xl border border-[#E4DFD4] bg-white">
                <p className="text-xs text-[#505A53]">Target Anggaran (RAB)</p>
                <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#152019]">
                  {formatRupiah(kpis?.targetBudgetIdr ?? 1688862627)}
                </p>
              </div>
              <div className="p-5 rounded-xl border border-[#E4DFD4] bg-white">
                <p className="text-xs text-[#505A53]">Dana Terverifikasi</p>
                <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#076E36]">
                  {formatRupiah(kpis?.totalVerifiedIncomeIdr ?? 0)}
                </p>
                <p className="mt-1 text-[11px] text-[#505A53]">
                  {kpis?.pendingDonationCount ?? 0} menunggu verifikasi
                </p>
              </div>
              <div className="p-5 rounded-xl border border-[#E4DFD4] bg-white">
                <p className="text-xs text-[#505A53]">Pengeluaran Dibayar</p>
                <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#152019]">
                  {formatRupiah(kpis?.totalPaidExpenseIdr ?? 0)}
                </p>
                <p className="mt-1 text-[11px] text-[#505A53]">
                  Saldo kas: {formatRupiah(kpis?.cashBalanceIdr ?? 0)}
                </p>
              </div>
              <div className="p-5 rounded-xl border border-[#E4DFD4] bg-white">
                <p className="text-xs text-[#505A53]">Sisa Kebutuhan Dana</p>
                <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#A86506]">
                  {formatRupiah(kpis?.remainingNeedIdr ?? 1688862627)}
                </p>
              </div>
            </div>

            <div className="p-6 rounded-xl border border-[#E4DFD4] bg-white">
              <h2 className="text-sm font-semibold text-[#152019]">Arus Kas Bulanan</h2>
              <p className="mt-0.5 text-xs text-[#505A53]">
                Perbandingan pemasukan terverifikasi dan pengeluaran dibayar per bulan.
              </p>

              <div className="mt-5 h-72 w-full">
                {loadingData ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#505A53]">
                    Memuat grafik...
                  </div>
                ) : dashboard && dashboard.cashflowSeries.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboard.cashflowSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#505A53' }} />
                      <YAxis
                        tickFormatter={(v) => `${Math.round(Number(v) / 1_000_000)}jt`}
                        tick={{ fontSize: 12, fill: '#505A53' }}
                      />
                      <Tooltip formatter={(val) => formatRupiah(Number(val))} />
                      <Legend />
                      <Bar dataKey="income" name="Pemasukan" fill="#076E36" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expense" name="Pengeluaran" fill="#F4A620" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center border border-dashed border-[#E4DFD4] rounded-lg p-6">
                    <ClipboardList className="w-6 h-6 text-[#505A53] opacity-60 mb-2" />
                    <p className="text-sm font-medium text-[#152019]">Belum ada transaksi terverifikasi</p>
                    <p className="mt-1 text-xs text-[#505A53]">
                      Grafik arus kas bulanan tampil otomatis begitu transaksi pemasukan atau pengeluaran dicatat.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'donations' ? (
          <DonationsTab
            items={donations}
            packages={packages}
            onRefresh={loadAllAdminData}
            onMessage={showMessage}
            onExportCsv={handleExportCsv}
            onPreviewProof={handlePreviewProof}
          />
        ) : null}

        {tab === 'expenses' ? (
          <ExpensesTab
            items={expenses}
            onRefresh={loadAllAdminData}
            onMessage={showMessage}
            onExportCsv={handleExportCsv}
            onPreviewProof={handlePreviewProof}
          />
        ) : null}

        {tab === 'admins' ? (
          <AdminAccountsTab
            admins={adminAccounts}
            currentAdminId={activeAdmin.id}
            onRefresh={loadAllAdminData}
            onMessage={showMessage}
          />
        ) : null}

        {tab === 'progress' ? (
          <div className="space-y-8">
            <div className="grid lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleCreateProgress}
                className="p-5 rounded-xl border border-[#E4DFD4] bg-white space-y-3.5 text-sm"
              >
                <h2 className="font-display text-xl font-semibold text-[#152019]">
                  Publikasi Update Progres Fisik
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Judul update (mis. Pembongkaran Area Wudhu Putra)"
                  value={progTitle}
                  onChange={(e) => setProgTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Tahap (mis. Tahap 03)"
                    value={progPhase}
                    onChange={(e) => setProgPhase(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  />
                  <input
                    type="date"
                    required
                    value={progDate}
                    onChange={(e) => setProgDate(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={progCat}
                    onChange={(e) => setProgCat(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  >
                    {GALLERY_CATEGORIES.filter((c) => c.key !== 'all').map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={progPct}
                    onChange={(e) => setProgPct(e.target.value)}
                    placeholder="% Fisik"
                    className="px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] font-mono tabular-nums"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder="Ringkasan progres pekerjaan..."
                  value={progSummary}
                  onChange={(e) => setProgSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#055228] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Publikasikan Update</span>
                </button>
              </form>

              <form
                onSubmit={handleCreateMedia}
                className="p-5 rounded-xl border border-[#E4DFD4] bg-white space-y-3.5 text-sm"
              >
                <h2 className="font-display text-xl font-semibold text-[#152019]">
                  Tambah Foto Galeri Before / After
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={mediaCat}
                    onChange={(e) => setMediaCat(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  >
                    {GALLERY_CATEGORIES.filter((c) => c.key !== 'all').map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                  <select
                    value={mediaType}
                    onChange={(e) => setMediaType(e.target.value as 'before' | 'after' | 'progress')}
                    className="px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  >
                    <option value="before">Kondisi Eksisting</option>
                    <option value="after">Render Desain</option>
                    <option value="progress">Model 3D / Progres</option>
                  </select>
                </div>
                <label className="flex items-center justify-center gap-2 p-4 rounded-lg border border-dashed border-[#076E36]/40 bg-[#FAF8F4] text-xs font-medium text-[#076E36] cursor-pointer hover:bg-[#E7F3EC]/60">
                  <Upload className="w-4 h-4" />
                  <span>
                    {uploadingMedia
                      ? 'Mengunggah...'
                      : mediaPath
                        ? 'Foto terunggah — klik untuk ganti'
                        : 'Pilih Foto (JPG/PNG/WebP, maks 5MB)'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => handleUploadPublicImage(e.target.files?.[0], 'media')}
                  />
                </label>
                <input
                  type="text"
                  required
                  placeholder="Caption foto arsitektur / lapangan"
                  value={mediaCaption}
                  onChange={(e) => setMediaCaption(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#055228] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Simpan ke Galeri Publik</span>
                </button>
              </form>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-sm text-[#152019]">
                Daftar Update Progres ({progressUpdates.length})
              </h3>
              <div className="divide-y divide-[#E4DFD4] rounded-xl border border-[#E4DFD4] bg-white">
                {progressUpdates.map((u) => (
                  <div key={u.id} className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#505A53]">
                        {u.phaseLabel} · {formatDateId(u.publishedAt)} · Fisik {u.completionPct}%
                      </p>
                      <p className="text-sm font-semibold text-[#152019] mt-0.5">{u.title}</p>
                      <p className="text-xs text-[#505A53] mt-1">{u.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch(`/api/admin/progress-updates/${u.id}`, { method: 'DELETE' });
                        await loadAllAdminData();
                      }}
                      className="p-1.5 rounded hover:bg-[#FEE4E2] text-[#B42318] shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-sm text-[#152019]">
                Foto Galeri ({progressMedia.length})
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {progressMedia.map((m) => (
                  <div key={m.id} className="rounded-xl border border-[#E4DFD4] bg-white overflow-hidden flex flex-col">
                    <ImageWithFallback src={m.mediaPath} alt={m.caption} className="aspect-[4/3] w-full object-cover" />
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[#505A53]">
                          {MEDIA_TYPE_LABELS[m.mediaType]} · {m.category}
                        </p>
                        <p className="text-xs text-[#152019] mt-0.5 line-clamp-2">{m.caption}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminFetch(`/api/admin/progress-media/${m.id}`, { method: 'DELETE' });
                          await loadAllAdminData();
                        }}
                        className="text-xs text-[#B42318] hover:underline self-start cursor-pointer"
                      >
                        Hapus foto
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'reports' ? (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveReport}
              className="p-5 sm:p-6 rounded-xl border border-[#E4DFD4] bg-white space-y-4 text-sm"
            >
              <h2 className="font-display text-2xl font-semibold text-[#152019]">
                Publikasi Laporan Bulanan
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block">
                  <span className="text-xs text-[#505A53]">Periode (YYYY-MM)</span>
                  <input
                    type="month"
                    required
                    value={repPeriod}
                    onChange={(e) => setRepPeriod(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] font-mono"
                  />
                </label>
                <label className="block sm:col-span-2 lg:col-span-3">
                  <span className="text-xs text-[#505A53]">Judul Laporan</span>
                  <input
                    type="text"
                    required
                    placeholder="Laporan Transparansi Februari 2027"
                    value={repTitle}
                    onChange={(e) => setRepTitle(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-[#505A53]">Total Pemasukan (IDR)</span>
                  <input
                    type="number"
                    min={0}
                    value={repIncome}
                    onChange={(e) => setRepIncome(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-[#505A53]">Total Pengeluaran (IDR)</span>
                  <input
                    type="number"
                    min={0}
                    value={repExpense}
                    onChange={(e) => setRepExpense(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] font-mono tabular-nums"
                  />
                </label>
                <div className="sm:col-span-2">
                  <span className="text-xs text-[#505A53]">Dokumen Laporan (PDF/Gambar)</span>
                  <div className="mt-1 flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] text-xs font-medium cursor-pointer hover:bg-[#F2EFE7]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingReport ? 'Mengunggah...' : 'Unggah PDF'}</span>
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => handleUploadReport(e.target.files?.[0])}
                      />
                    </label>
                    {repPath ? <span className="text-xs text-[#076E36]">File siap dipublikasikan</span> : null}
                  </div>
                </div>
              </div>
              <textarea
                rows={2}
                placeholder="Ringkasan singkat laporan bulanan..."
                value={repSummary}
                onChange={(e) => setRepSummary(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={repPublished}
                  onChange={(e) => setRepPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#076E36]"
                />
                <span>Publikasikan ke halaman transparansi publik</span>
              </label>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#055228] cursor-pointer"
              >
                Simpan Laporan Bulanan
              </button>
            </form>

            <div className="rounded-xl border border-[#E4DFD4] bg-white divide-y divide-[#E4DFD4]">
              {monthlyReports.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#505A53]">Belum ada arsip laporan bulanan.</p>
              ) : (
                monthlyReports.map((r) => (
                  <div key={r.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <p className="text-xs text-[#505A53]">
                        {formatMonthId(r.periodMonth)} · {r.isPublished ? 'Publik' : 'Draf'}
                      </p>
                      <p className="font-semibold text-[#152019]">{r.title}</p>
                      <p className="text-xs font-mono tabular-nums text-[#505A53]">
                        Masuk {formatRupiah(r.totalIncomeIdr)} · Keluar {formatRupiah(r.totalExpenseIdr)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch(`/api/admin/monthly-reports/${r.id}`, { method: 'DELETE' });
                        await loadAllAdminData();
                      }}
                      className="p-1.5 rounded hover:bg-[#FEE4E2] text-[#B42318] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {tab === 'settings' ? (
          <div className="grid lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-7 p-6 rounded-xl border border-[#E4DFD4] bg-white space-y-4 text-sm"
            >
              <h2 className="font-display text-2xl font-semibold text-[#152019]">
                Pengaturan QRIS Resmi &amp; Rekening
              </h2>
              <label className="block">
                <span className="text-xs font-medium text-[#505A53]">Nama Penerima Resmi QRIS</span>
                <input
                  type="text"
                  required
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#505A53]">NMID (Opsional)</span>
                <input
                  type="text"
                  value={nmid}
                  onChange={(e) => setNmid(e.target.value)}
                  placeholder="Contoh: ID1027..."
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] font-mono"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#505A53]">Informasi Transfer Bank / Tunai</span>
                <textarea
                  rows={2}
                  value={bankInfo}
                  onChange={(e) => setBankInfo(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
                />
              </label>
              <div className="pt-2">
                <span className="block text-xs font-medium text-[#505A53] mb-2">
                  Unggah Gambar QRIS Resmi Bank / PJSP
                </span>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#076E36] text-[#076E36] text-xs font-medium hover:bg-[#076E36] hover:text-white transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingQris ? 'Mengunggah QRIS...' : 'Unggah Gambar QRIS Resmi'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => handleUploadPublicImage(e.target.files?.[0], 'qris')}
                  />
                </label>
              </div>
              <div className="pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#055228] cursor-pointer"
                >
                  Simpan Pengaturan
                </button>
              </div>
            </form>

            <div className="lg:col-span-5 space-y-6">
              <div className="p-6 rounded-xl border border-[#E4DFD4] bg-white flex flex-col items-center text-center">
                <p className="text-xs font-medium text-[#505A53] mb-3">Pratinjau QRIS Publik</p>
                <QrisCanvas
                  imagePath={qrisImagePath}
                  merchantName={merchantName}
                  nmid={nmid}
                  size={200}
                />
              </div>

              <div className="p-5 rounded-xl border border-[#E4DFD4] bg-white text-xs space-y-2.5 text-[#3F4A42]">
                <p className="font-semibold text-sm text-[#152019]">
                  Berkas Migrasi Neon &amp; Vercel
                </p>
                <p>
                  Skema PostgreSQL Neon beserta seed data awal (Rp0) yang sesuai Drizzle tersedia di:
                </p>
                <p className="font-mono bg-[#FAF8F4] px-3 py-2 rounded border border-[#E4DFD4] text-[#152019]">
                  neon/schema.sql
                </p>
                <p>
                  Atau jalankan <span className="font-mono">npm run db:push</span> lalu{' '}
                  <span className="font-mono">npm run db:seed</span>. Daftar variabel ada di{' '}
                  <span className="font-mono">.env.example</span>.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'audit' ? (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#152019]">
                Audit Log Aktivitas Admin
              </h2>
              <p className="mt-1 text-xs text-[#505A53]">
                Seluruh tindakan tambah, ubah, verifikasi, publikasi, kelola admin, unggah bukti, hapus, dan ekspor CSV tercatat otomatis.
              </p>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[#E4DFD4] bg-white">
              {auditLogs.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#505A53]">Belum ada aktivitas tercatat.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E4DFD4] text-[#505A53]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Waktu</th>
                      <th className="px-4 py-3 font-medium">Admin</th>
                      <th className="px-4 py-3 font-medium">Aksi</th>
                      <th className="px-4 py-3 font-medium">Tabel / ID</th>
                      <th className="px-4 py-3 font-medium">Ringkasan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4DFD4]">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3 font-mono tabular-nums text-[#505A53] whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-3 text-[#152019]">{log.actorEmail}</td>
                        <td className="px-4 py-3 font-mono font-medium text-[#076E36]">{log.action}</td>
                        <td className="px-4 py-3 font-mono text-[#505A53]">
                          {log.tableName} #{log.recordId}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#505A53] max-w-xs truncate">
                          {log.diffJson || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : null}
      </main>

      {proofPreview ? (
        <div
          className="fixed inset-0 z-50 bg-[#152019]/80 flex items-center justify-center p-4"
          onClick={() => {
            URL.revokeObjectURL(proofPreview.url);
            setProofPreview(null);
          }}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] bg-white rounded-xl overflow-hidden border border-[#E4DFD4] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[#E4DFD4] flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-[#152019] truncate">
                Bukti Privat: {proofPreview.fileName}
              </p>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(proofPreview.url);
                  setProofPreview(null);
                }}
                className="p-1.5 rounded hover:bg-[#F2EFE7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex-1 overflow-auto bg-[#F2EFE7] flex items-center justify-center min-h-[300px]">
              {proofPreview.isPdf ? (
                <iframe src={proofPreview.url} title="Bukti PDF" className="w-full h-[70vh] rounded bg-white" />
              ) : (
                <img src={proofPreview.url} alt="Bukti transfer atau nota" className="max-h-[70vh] object-contain rounded" />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
