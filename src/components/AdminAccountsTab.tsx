import { useState, type FormEvent } from 'react';
import { KeyRound, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { adminFetch } from '../lib/adminAuth.ts';
import { formatDateId } from '../lib/constants.ts';

export interface AdminAccountRow {
  id: number;
  email: string;
  displayName: string | null;
  createdAt: string;
  hasPassword: boolean;
}

interface Props {
  admins: AdminAccountRow[];
  currentAdminId: number | null;
  onRefresh: () => Promise<void>;
  onMessage: (msg: { type: 'success' | 'error'; text: string }) => void;
}

export function AdminAccountsTab({ admins, currentAdminId, onRefresh, onMessage }: Props) {
  const [formOpen, setFormOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState<AdminAccountRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      onMessage({ type: 'error', text: 'Password minimal 8 karakter.' });
      return;
    }
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          displayName: displayName.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menambahkan admin baru.');
      setDisplayName('');
      setEmail('');
      setPassword('');
      setFormOpen(false);
      onMessage({ type: 'success', text: `Admin baru (${json.item.email}) berhasil ditambahkan.` });
      await onRefresh();
    } catch (err) {
      onMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menambahkan admin.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (newPassword.length < 8) {
      onMessage({ type: 'error', text: 'Password baru minimal 8 karakter.' });
      return;
    }
    setResetting(true);
    try {
      const res = await adminFetch(`/api/admin/admins/${resetTarget.id}/password`, {
        method: 'PUT',
        body: JSON.stringify({ newPassword }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memperbarui password.');
      setResetTarget(null);
      setNewPassword('');
      onMessage({ type: 'success', text: `Password untuk ${resetTarget.email} berhasil diperbarui.` });
    } catch (err) {
      onMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memperbarui password.',
      });
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async (admin: AdminAccountRow) => {
    try {
      const res = await adminFetch(`/api/admin/admins/${admin.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus admin.');
      onMessage({ type: 'success', text: `Akun admin ${admin.email} telah dihapus.` });
      await onRefresh();
    } catch (err) {
      onMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus admin.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#152019]">
            Manajemen Akun Admin
          </h2>
          <p className="mt-1 text-xs text-[#505A53]">
            Kelola akun pengurus yang memiliki akses penuh ke CMS Masjid JGC (seluruh akun memiliki peran admin).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#055228] cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Tambah Admin Baru</span>
        </button>
      </div>

      {formOpen ? (
        <form
          onSubmit={handleCreate}
          className="p-5 sm:p-6 rounded-xl border border-[#E4DFD4] bg-white space-y-4 text-sm"
        >
          <div className="flex items-center justify-between border-b border-[#E4DFD4] pb-3">
            <h3 className="text-sm font-semibold text-[#152019]">Tambah Akun Admin Baru</h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Tutup form"
              className="p-1.5 rounded-md hover:bg-[#F2EFE7] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#505A53]">Nama Lengkap *</span>
              <input
                type="text"
                required
                minLength={2}
                placeholder="Contoh: Bendahara Ta'mir"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#505A53]">Email Admin *</span>
              <input
                type="email"
                required
                placeholder="bendahara@masjidjgc.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#505A53]">Password Awal (min. 8 karakter) *</span>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Minimal 8 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#E4DFD4] bg-[#FAF8F4] text-xs font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#055228] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Admin'}</span>
            </button>
          </div>
        </form>
      ) : null}

      {resetTarget ? (
        <form
          onSubmit={handleResetPassword}
          className="p-5 rounded-xl border border-[#F4A620]/50 bg-[#FEF6E4] space-y-3 text-sm"
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-[#152019]">
              Ubah Password: {resetTarget.email}
            </p>
            <button
              type="button"
              onClick={() => {
                setResetTarget(null);
                setNewPassword('');
              }}
              className="p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="password"
              required
              minLength={8}
              placeholder="Password baru (minimal 8 karakter)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-[#E4DFD4] bg-white"
            />
            <button
              type="submit"
              disabled={resetting}
              className="px-5 py-2 rounded-lg bg-[#076E36] text-white text-xs font-medium hover:bg-[#055228] disabled:opacity-60 cursor-pointer"
            >
              {resetting ? 'Menyimpan...' : 'Perbarui Password'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[#E4DFD4] bg-white">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-[#E4DFD4] text-xs text-[#505A53]">
            <tr>
              <th className="px-4 py-3 font-medium">Nama &amp; Email</th>
              <th className="px-4 py-3 font-medium">Status Kredensial</th>
              <th className="px-4 py-3 font-medium">Terdaftar</th>
              <th className="px-4 py-3 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4DFD4]">
            {admins.map((admin) => {
              const isSelf = currentAdminId === admin.id;
              return (
                <tr key={admin.id} className="hover:bg-[#FAF8F4]">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#152019]">
                      {admin.displayName || 'Admin Masjid JGC'}
                      {isSelf ? (
                        <span className="ml-2 text-[11px] font-normal text-[#076E36]">(Sedang aktif)</span>
                      ) : null}
                    </p>
                    <p className="text-xs font-mono text-[#505A53]">{admin.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className={admin.hasPassword ? 'text-[#076E36] font-medium' : 'text-[#A86506] font-medium'}>
                      {admin.hasPassword ? 'Aktif (Password)' : 'Belum diatur'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#505A53] whitespace-nowrap">
                    {formatDateId(admin.createdAt.slice(0, 10))}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(admin);
                          setNewPassword('');
                        }}
                        title="Ubah password"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E4DFD4] bg-[#FAF8F4] text-xs text-[#152019] hover:bg-[#F2EFE7] cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Password</span>
                      </button>
                      {!isSelf && admins.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(admin)}
                          title="Hapus admin"
                          className="p-1.5 rounded hover:bg-[#FEE4E2] text-[#B42318] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
