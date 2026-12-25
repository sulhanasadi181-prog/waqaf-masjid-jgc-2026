import { useState, type FormEvent } from 'react';
import { Download, Eye, Plus, Trash2, Upload, Pencil, X } from 'lucide-react';
import { adminFetch } from '../lib/adminAuth.ts';
import {
  CHANNEL_LABELS,
  DONATION_STATUS_LABELS,
  EXPENSE_STATUS_LABELS,
  RAB_DIVISIONS,
  formatDateId,
  formatRupiah,
} from '../lib/constants.ts';
import type { AdminDonation, AdminExpense, DonationPackage } from '../types/app.ts';

interface DonationsTabProps {
  items: AdminDonation[];
  packages: DonationPackage[];
  onRefresh: () => Promise<void>;
  onMessage: (msg: { type: 'success' | 'error'; text: string }) => void;
  onExportCsv: (type: 'donations' | 'expenses') => Promise<void>;
  onPreviewProof: (fileName: string) => Promise<void>;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export function DonationsTab({
  items,
  packages,
  onRefresh,
  onMessage,
  onExportCsv,
  onPreviewProof,
}: DonationsTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [packageId, setPackageId] = useState<string>('');
  const [donorInitials, setDonorInitials] = useState('Anonim');
  const [internalDonorName, setInternalDonorName] = useState('');
  const [internalDonorContact, setInternalDonorContact] = useState('');
  const [channel, setChannel] = useState<'qris' | 'transfer' | 'cash'>('qris');
  const [amountIdr, setAmountIdr] = useState('');
  const [donatedAt, setDonatedAt] = useState(todayIso());
  const [status, setStatus] = useState<'pending' | 'verified' | 'rejected'>('pending');
  const [isPublished, setIsPublished] = useState(false);
  const [proofPath, setProofPath] = useState('');
  const [notes, setNotes] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setPackageId('');
    setDonorInitials('Anonim');
    setInternalDonorName('');
    setInternalDonorContact('');
    setChannel('qris');
    setAmountIdr('');
    setDonatedAt(todayIso());
    setStatus('pending');
    setIsPublished(false);
    setProofPath('');
    setNotes('');
  };

  const openEdit = (d: AdminDonation) => {
    setEditingId(d.id);
    setPackageId(d.packageId ? String(d.packageId) : '');
    setDonorInitials(d.donorInitials);
    setInternalDonorName(d.internalDonorName || '');
    setInternalDonorContact(d.internalDonorContact || '');
    setChannel(d.channel);
    setAmountIdr(String(d.amountIdr));
    setDonatedAt(d.donatedAt);
    setStatus(d.status);
    setIsPublished(d.isPublished);
    setProofPath(d.proofPath || '');
    setNotes(d.notes || '');
    setFormOpen(true);
  };

  const handleUploadProof = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await adminFetch('/api/admin/upload/private-proof', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload bukti gagal.');
      setProofPath(json.proofPath);
      onMessage({ type: 'success', text: 'Bukti mutasi berhasil diunggah secara privat.' });
    } catch (err) {
      onMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Upload bukti gagal.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountIdr.replace(/\D/g, ''));
    if (!numericAmount || numericAmount <= 0) {
      onMessage({ type: 'error', text: 'Nominal donasi harus lebih dari Rp0.' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        packageId: packageId ? Number(packageId) : null,
        donorInitials: donorInitials.trim() || 'Anonim',
        internalDonorName: internalDonorName.trim() || null,
        internalDonorContact: internalDonorContact.trim() || null,
        channel,
        amountIdr: numericAmount,
        donatedAt,
        status,
        isPublished: status === 'verified' ? isPublished : false,
        proofPath: proofPath || null,
        notes: notes.trim() || null,
      };
      const url = editingId ? `/api/admin/donations/${editingId}` : '/api/admin/donations';
      const res = await adminFetch(url, {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan donasi.');
      onMessage({
        type: 'success',
        text: editingId ? 'Data donasi diperbarui.' : 'Pemasukan donasi baru dicatat.',
      });
      resetForm();
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan donasi.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await adminFetch(`/api/admin/donations/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || 'Gagal menghapus.');
      }
      onMessage({ type: 'success', text: 'Transaksi pemasukan dihapus.' });
      await onRefresh();
    } catch (err) {
      onMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menghapus.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1C211D]">
            Manajemen Pemasukan Amal (Manual)
          </h2>
          <p className="mt-1 text-xs text-[#525953]">
            Hanya kolom <strong>Inisial Publik</strong> yang muncul di website publik saat status Terverifikasi &amp; Dipublikasikan.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onExportCsv('donations')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E3DCD0] bg-white text-xs font-medium text-[#1C211D] hover:bg-[#F5F1E8] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#0E4E27] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Catat Pemasukan</span>
          </button>
        </div>
      </div>

      {formOpen ? (
        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 rounded-xl border border-[#E3DCD0] bg-[#FBF9F4] space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E3DCD0] pb-3">
            <h3 className="text-sm font-semibold text-[#1C211D]">
              {editingId ? `Edit Pemasukan #${editingId}` : 'Catat Transaksi Pemasukan Baru'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Tutup form"
              className="p-1.5 rounded-md hover:bg-[#EBE5D8] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Tanggal Transaksi *</span>
              <input
                type="date"
                required
                value={donatedAt}
                onChange={(e) => setDonatedAt(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white font-mono text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Kanal Pembayaran *</span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'qris' | 'transfer' | 'cash')}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              >
                <option value="qris">QRIS</option>
                <option value="transfer">Transfer Bank</option>
                <option value="cash">Tunai</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Nominal (Rupiah) *</span>
              <input
                type="number"
                required
                min={1}
                placeholder="500000"
                value={amountIdr}
                onChange={(e) => setAmountIdr(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white font-mono tabular-nums text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Paket Pilihan</span>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              >
                <option value="">— Tanpa paket spesifik —</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Inisial Publik / Anonim *</span>
              <input
                type="text"
                required
                maxLength={24}
                placeholder="Mis. B.S. atau Anonim"
                value={donorInitials}
                onChange={(e) => setDonorInitials(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Status Verifikasi *</span>
              <select
                value={status}
                onChange={(e) => {
                  const val = e.target.value as 'pending' | 'verified' | 'rejected';
                  setStatus(val);
                  if (val !== 'verified') setIsPublished(false);
                }}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              >
                <option value="pending">Menunggu Verifikasi</option>
                <option value="verified">Terverifikasi</option>
                <option value="rejected">Ditolak</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Nama Lengkap (Internal/Privat)</span>
              <input
                type="text"
                placeholder="Tidak ditampilkan ke publik"
                value={internalDonorName}
                onChange={(e) => setInternalDonorName(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Kontak WA/Email (Internal/Privat)</span>
              <input
                type="text"
                placeholder="Opsional untuk arsip bendahara"
                value={internalDonorContact}
                onChange={(e) => setInternalDonorContact(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              />
            </label>

            <div className="block">
              <span className="text-xs font-medium text-[#525953]">Bukti Mutasi / Struk (Privat)</span>
              <div className="mt-1 flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-xs font-medium hover:bg-[#F5F1E8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Mengunggah...' : 'Unggah File'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(e) => handleUploadProof(e.target.files?.[0])}
                  />
                </label>
                {proofPath ? (
                  <button
                    type="button"
                    onClick={() => onPreviewProof(proofPath)}
                    className="text-xs text-[#076E36] underline cursor-pointer"
                  >
                    Lihat bukti
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <label className="block text-sm">
            <span className="text-xs font-medium text-[#525953]">Catatan Internal</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
            />
          </label>

          <label className="flex items-center gap-2 text-sm text-[#1C211D]">
            <input
              type="checkbox"
              disabled={status !== 'verified'}
              checked={status === 'verified' && isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-4 h-4 accent-[#076E36]"
            />
            <span>
              Tampilkan inisial &amp; nominal di papan transparansi publik (aktif bila status Terverifikasi)
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-lg border border-[#E3DCD0] bg-white text-xs font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#0E4E27] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Pemasukan'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[#E3DCD0] bg-[#FBF9F4]">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#525953]">
            Belum ada catatan pemasukan. Saldo awal Rp0. Klik &ldquo;Catat Pemasukan&rdquo; setelah menerima mutasi QRIS/transfer/tunai.
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#E3DCD0] text-xs text-[#525953]">
              <tr>
                <th className="px-4 py-3 font-medium">Tanggal</th>
                <th className="px-4 py-3 font-medium">Inisial / Internal</th>
                <th className="px-4 py-3 font-medium">Kanal &amp; Paket</th>
                <th className="px-4 py-3 font-medium text-right">Nominal</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DCD0]">
              {items.map((d) => (
                <tr key={d.id} className="hover:bg-[#F5F1E8]/60">
                  <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#525953] whitespace-nowrap">
                    {formatDateId(d.donatedAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-[#1C211D]">{d.donorInitials}</span>
                    {d.internalDonorName ? (
                      <span className="block text-[11px] text-[#525953]">
                        Privat: {d.internalDonorName}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#525953]">
                    <span className="font-medium text-[#1C211D]">{CHANNEL_LABELS[d.channel]}</span>
                    {d.packageTitle ? <span className="block">{d.packageTitle}</span> : null}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums font-semibold text-[#076E36] text-right whitespace-nowrap">
                    {formatRupiah(d.amountIdr)}
                  </td>
                  <td className="px-4 py-3 text-xs whitespace-nowrap">
                    <span
                      className={
                        d.status === 'verified'
                          ? 'text-[#076E36] font-medium'
                          : d.status === 'rejected'
                            ? 'text-[#B42318] font-medium'
                            : 'text-[#B97507] font-medium'
                      }
                    >
                      {DONATION_STATUS_LABELS[d.status]}
                    </span>
                    <span className="block text-[11px] text-[#525953]">
                      {d.isPublished ? 'Publik' : 'Internal'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {d.proofPath ? (
                        <button
                          type="button"
                          onClick={() => onPreviewProof(d.proofPath!)}
                          title="Lihat bukti"
                          className="p-1.5 rounded hover:bg-[#EBE5D8] text-[#1E78E8] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => openEdit(d)}
                        title="Edit"
                        className="p-1.5 rounded hover:bg-[#EBE5D8] text-[#1C211D] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(d.id)}
                        title="Hapus"
                        className="p-1.5 rounded hover:bg-[#FEE4E2] text-[#B42318] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

interface ExpensesTabProps {
  items: AdminExpense[];
  onRefresh: () => Promise<void>;
  onMessage: (msg: { type: 'success' | 'error'; text: string }) => void;
  onExportCsv: (type: 'donations' | 'expenses') => Promise<void>;
  onPreviewProof: (fileName: string) => Promise<void>;
}

export function ExpensesTab({
  items,
  onRefresh,
  onMessage,
  onExportCsv,
  onPreviewProof,
}: ExpensesTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [rabDivision, setRabDivision] = useState<string>(RAB_DIVISIONS[0]);
  const [description, setDescription] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [amountIdr, setAmountIdr] = useState('');
  const [spentAt, setSpentAt] = useState(todayIso());
  const [status, setStatus] = useState<'draft' | 'approved' | 'paid'>('draft');
  const [isPublished, setIsPublished] = useState(false);
  const [proofPath, setProofPath] = useState('');
  const [notes, setNotes] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setRabDivision(RAB_DIVISIONS[0]);
    setDescription('');
    setVendorName('');
    setInvoiceNumber('');
    setAmountIdr('');
    setSpentAt(todayIso());
    setStatus('draft');
    setIsPublished(false);
    setProofPath('');
    setNotes('');
  };

  const openEdit = (e: AdminExpense) => {
    setEditingId(e.id);
    setRabDivision(e.rabDivision);
    setDescription(e.description);
    setVendorName(e.vendorName);
    setInvoiceNumber(e.invoiceNumber || '');
    setAmountIdr(String(e.amountIdr));
    setSpentAt(e.spentAt);
    setStatus(e.status);
    setIsPublished(e.isPublished);
    setProofPath(e.proofPath || '');
    setNotes(e.notes || '');
    setFormOpen(true);
  };

  const handleUploadProof = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await adminFetch('/api/admin/upload/private-proof', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload nota gagal.');
      setProofPath(json.proofPath);
      onMessage({ type: 'success', text: 'Nota/kuitansi berhasil diunggah secara privat.' });
    } catch (err) {
      onMessage({ type: 'error', text: err instanceof Error ? err.message : 'Upload nota gagal.' });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountIdr.replace(/\D/g, ''));
    if (!numericAmount || numericAmount <= 0) {
      onMessage({ type: 'error', text: 'Nominal pengeluaran harus lebih dari Rp0.' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        rabDivision,
        description: description.trim(),
        vendorName: vendorName.trim(),
        invoiceNumber: invoiceNumber.trim() || null,
        amountIdr: numericAmount,
        spentAt,
        status,
        isPublished,
        proofPath: proofPath || null,
        notes: notes.trim() || null,
      };
      const url = editingId ? `/api/admin/expenses/${editingId}` : '/api/admin/expenses';
      const res = await adminFetch(url, {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan pengeluaran.');
      onMessage({ type: 'success', text: editingId ? 'Pengeluaran diperbarui.' : 'Pengeluaran baru dicatat.' });
      resetForm();
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await adminFetch(`/api/admin/expenses/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || 'Gagal menghapus.');
      }
      onMessage({ type: 'success', text: 'Pengeluaran dihapus.' });
      await onRefresh();
    } catch (err) {
      onMessage({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menghapus.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1C211D]">
            Manajemen Pengeluaran &amp; RAB
          </h2>
          <p className="mt-1 text-xs text-[#525953]">
            Catat realisasi material &amp; jasa per divisi RAB. Pengeluaran berstatus Dibayar &amp; Publik masuk ke rekap publik.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onExportCsv('expenses')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E3DCD0] bg-white text-xs font-medium text-[#1C211D] hover:bg-[#F5F1E8] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#146C36] text-white text-xs font-medium hover:bg-[#0E4E27] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Catat Pengeluaran</span>
          </button>
        </div>
      </div>

      {formOpen ? (
        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 rounded-xl border border-[#E3DCD0] bg-[#FBF9F4] space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E3DCD0] pb-3">
            <h3 className="text-sm font-semibold text-[#1C211D]">
              {editingId ? `Edit Pengeluaran #${editingId}` : 'Catat Realisasi Pengeluaran'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Tutup form"
              className="p-1.5 rounded-md hover:bg-[#EBE5D8] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#525953]">Divisi RAB *</span>
              <select
                value={rabDivision}
                onChange={(e) => setRabDivision(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              >
                {RAB_DIVISIONS.map((div) => (
                  <option key={div} value={div}>{div}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Tanggal Belanja *</span>
              <input
                type="date"
                required
                value={spentAt}
                onChange={(e) => setSpentAt(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white font-mono text-sm"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#525953]">Uraian Material / Jasa *</span>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Pembelian pipa PPR dan kran wudhu tahap 1"
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Nominal (Rupiah) *</span>
              <input
                type="number"
                required
                min={1}
                value={amountIdr}
                onChange={(e) => setAmountIdr(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white font-mono tabular-nums text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Vendor / Toko *</span>
              <input
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Nomor Kuitansi / Invoice</span>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white font-mono text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#525953]">Status Pembayaran *</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'approved' | 'paid')}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
              >
                <option value="draft">Draf</option>
                <option value="approved">Disetujui</option>
                <option value="paid">Dibayar</option>
              </select>
            </label>

            <div className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#525953]">Bukti Nota / Invoice (Privat)</span>
              <div className="mt-1 flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-xs font-medium hover:bg-[#F5F1E8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Mengunggah...' : 'Unggah Nota'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(e) => handleUploadProof(e.target.files?.[0])}
                  />
                </label>
                {proofPath ? (
                  <button
                    type="button"
                    onClick={() => onPreviewProof(proofPath)}
                    className="text-xs text-[#146C36] underline cursor-pointer"
                  >
                    Lihat nota
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <label className="block text-sm">
            <span className="text-xs font-medium text-[#525953]">Catatan</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E3DCD0] bg-white text-sm"
            />
          </label>

          <label className="flex items-center gap-2 text-sm text-[#1C211D]">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-4 h-4 accent-[#146C36]"
            />
            <span>Publikasikan ke agregat RAB di halaman transparansi</span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-lg border border-[#E3DCD0] bg-white text-xs font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#146C36] text-white text-xs font-medium hover:bg-[#0E4E27] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Pengeluaran'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[#E3DCD0] bg-[#FBF9F4]">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#525953]">
            Belum ada catatan pengeluaran konstruksi. Klik &ldquo;Catat Pengeluaran&rdquo; saat realisasi belanja dimulai.
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#E3DCD0] text-xs text-[#525953]">
              <tr>
                <th className="px-4 py-3 font-medium">Tanggal</th>
                <th className="px-4 py-3 font-medium">Uraian &amp; Divisi RAB</th>
                <th className="px-4 py-3 font-medium">Vendor / Kuitansi</th>
                <th className="px-4 py-3 font-medium text-right">Nominal</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DCD0]">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F5F1E8]/60">
                  <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#525953] whitespace-nowrap">
                    {formatDateId(item.spentAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-[#1C211D]">{item.description}</span>
                    <span className="block text-[11px] text-[#525953]">{item.rabDivision}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#525953]">
                    <span className="text-[#1C211D]">{item.vendorName}</span>
                    {item.invoiceNumber ? (
                      <span className="block font-mono">{item.invoiceNumber}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums font-semibold text-[#1C211D] text-right whitespace-nowrap">
                    {formatRupiah(item.amountIdr)}
                  </td>
                  <td className="px-4 py-3 text-xs whitespace-nowrap">
                    <span className="font-medium text-[#1C211D]">{EXPENSE_STATUS_LABELS[item.status]}</span>
                    <span className="block text-[11px] text-[#525953]">
                      {item.isPublished ? 'Publik' : 'Internal'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {item.proofPath ? (
                        <button
                          type="button"
                          onClick={() => onPreviewProof(item.proofPath!)}
                          title="Lihat nota"
                          className="p-1.5 rounded hover:bg-[#EBE5D8] text-[#1E78E8] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        title="Edit"
                        className="p-1.5 rounded hover:bg-[#EBE5D8] text-[#1C211D] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        title="Hapus"
                        className="p-1.5 rounded hover:bg-[#FEE4E2] text-[#B42318] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
