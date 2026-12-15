import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileWarning,
  FolderPlus,
  KeyRound,
  Loader2,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  formatBytes,
  isPreviewableImage,
  isPreviewablePdf,
  validateBucketName,
  validateFolderName,
} from '../lib/formatters';
import { resolveFileForPreview } from '../lib/storageService';
import {
  DEFAULT_SUPABASE_ANON_KEY,
  hasEnvSupabaseUrl,
  validateSupabaseUrl,
} from '../lib/supabase';
import type { StorageFile, StorageFolder, SupabaseConfigState } from '../types/storage';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

function ModalShell({ title, onClose, children, maxWidthClass = 'max-w-md' }: ModalShellProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="font-display text-base font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* 1. Create Bucket Modal */
interface CreateBucketModalProps {
  submitting: boolean;
  onClose: () => void;
  onSubmit: (bucketName: string) => Promise<void>;
}

export function CreateBucketModal({ submitting, onClose, onSubmit }: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateBucketName(name);
    if (!validation.valid) {
      setError(validation.error ?? 'Nama bucket tidak valid.');
      return;
    }
    setError(null);
    await onSubmit(validation.normalized);
  };

  return (
    <ModalShell title="Buat Bucket Baru" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div>
          <label htmlFor="bucket-name-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Bucket (Akses Publik)
          </label>
          <input
            id="bucket-name-input"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value.toLowerCase());
              if (error) setError(null);
            }}
            placeholder="contoh: bucket-skripsi-2026"
            className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            Hanya huruf kecil (<span className="font-mono">a-z</span>), angka (<span className="font-mono">0-9</span>), dan tanda hubung (<span className="font-mono">-</span>). Bucket otomatis diatur ke akses publik.
          </p>
          {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#065F46] px-4 py-2 text-sm font-medium text-white hover:bg-[#047857] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{submitting ? 'Membuat...' : 'Buat bucket'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* 2. Create Folder Modal */
interface CreateFolderModalProps {
  bucketName: string;
  currentPath: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  bucketName,
  currentPath,
  submitting,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const locationPreview = currentPath ? `${bucketName}/${currentPath}/` : `${bucketName}/`;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateFolderName(name);
    if (!validation.valid) {
      setError(validation.error ?? 'Nama folder tidak valid.');
      return;
    }
    setError(null);
    await onSubmit(validation.normalized);
  };

  return (
    <ModalShell title="Buat Folder Baru" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Lokasi tujuan: <span className="font-mono font-medium text-slate-900">{locationPreview}</span>
        </div>

        <div>
          <label htmlFor="folder-name-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Folder
          </label>
          <input
            id="folder-name-input"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="contoh: Data_Mahasiswa"
            className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#065F46] px-4 py-2 text-sm font-medium text-white hover:bg-[#047857] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <FolderPlus className="h-4 w-4" />
            <span>{submitting ? 'Membuat...' : 'Buat folder'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* 3. Confirm Delete Bucket Modal */
interface ConfirmDeleteBucketModalProps {
  bucketName: string;
  fileCount: number;
  submitting: boolean;
  permissionBlockedDetail: string | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  onConfirmLocalRemove: () => void;
}

export function ConfirmDeleteBucketModal({
  bucketName,
  fileCount,
  submitting,
  permissionBlockedDetail,
  onClose,
  onConfirm,
  onConfirmLocalRemove,
}: ConfirmDeleteBucketModalProps) {
  const safeClose = () => {
    if (!submitting) onClose();
  };

  return (
    <ModalShell title="Hapus Bucket" onClose={safeClose}>
      <div className="p-5 space-y-4">
        {permissionBlockedDetail ? (
          <>
            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/80 p-3.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-950 space-y-1.5">
                <p className="font-semibold">
                  Penghapusan bucket via publishable key dibatasi oleh Supabase
                </p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Server Supabase menolak penghapusan bucket <span className="font-mono font-medium">{bucketName}</span> (<span className="font-mono">{permissionBlockedDetail}</span>). Isi file yang diizinkan sudah dibersihkan.
                </p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Anda dapat menghapus bucket ini dari tampilan & penyimpanan lokal aplikasi agar alur simulasi dan ringkasan kapasitas sidebar tetap teruji.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={safeClose}
                disabled={submitting}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={onConfirmLocalRemove}
                disabled={submitting}
                className="rounded-lg bg-[#065F46] px-4 py-2 text-sm font-medium text-white hover:bg-[#047857] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Hapus dari Tampilan Lokal
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/70 p-3.5">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-sm text-red-900 space-y-1">
                <p className="font-semibold">
                  Anda yakin ingin menghapus bucket <span className="font-mono">{bucketName}</span>?
                </p>
                <p className="text-xs text-red-700 leading-relaxed">
                  Seluruh isi bucket ({fileCount} file beserta seluruh folder dan file internal di dalamnya) akan dikosongkan dan dihapus dari Supabase Storage.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={safeClose}
                disabled={submitting}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                <span>{submitting ? 'Mengosongkan & Menghapus...' : 'Kosongkan & Hapus Bucket'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
}

/* 4. Confirm Delete File / Folder Modal */
interface ConfirmDeleteItemModalProps {
  target: StorageFile | StorageFolder;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteItemModal({
  target,
  submitting,
  onClose,
  onConfirm,
}: ConfirmDeleteItemModalProps) {
  const isFolder = target.kind === 'folder';

  return (
    <ModalShell title={isFolder ? 'Hapus Folder' : 'Hapus File'} onClose={onClose}>
      <div className="p-5 space-y-4">
        <p className="text-sm text-slate-700 leading-relaxed">
          {isFolder ? (
            <>
              Folder <span className="font-semibold text-slate-900">{target.name}</span> beserta seluruh file di dalamnya akan dihapus permanen dari bucket.
            </>
          ) : (
            <>
              File <span className="font-semibold text-slate-900">{target.name}</span> akan dihapus permanen dari Supabase Storage.
            </>
          )}
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? 'Menghapus...' : 'Hapus Permanen'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* 5. Quick Supabase Config Inline Bar (shown when VITE_SUPABASE_URL is not configured yet) */
interface SupabaseQuickSetupBarProps {
  initialKey: string;
  onSave: (url: string, anonKey: string) => void;
}

export function SupabaseQuickSetupBar({ initialKey, onSave }: SupabaseQuickSetupBarProps) {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState(initialKey || DEFAULT_SUPABASE_ANON_KEY);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateSupabaseUrl(url);
    if (!validation.valid) {
      setError(validation.error ?? 'URL Supabase tidak valid.');
      return;
    }
    setError(null);
    onSave(validation.normalized, anonKey);
  };

  return (
    <div className="rounded-xl border border-emerald-200 bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#065F46]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Konfigurasi Cepat Supabase Storage
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Variabel lingkungan <span className="font-mono">VITE_SUPABASE_URL</span> belum diatur. Masukkan Supabase Project URL Anda untuk menyimpan ke browser (<span className="font-mono">localStorage</span>) dan langsung menggunakan aplikasi.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError(null);
              }}
              placeholder="https://project-anda.supabase.co"
              aria-label="Supabase Project URL"
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            <button
              type="button"
              onClick={() => setShowKeyInput((prev) => !prev)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showKeyInput ? 'Sembunyikan API Key' : 'Ubah API Key'}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#065F46] px-4 py-2 text-sm font-medium text-white hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Simpan & Hubungkan
            </button>
          </div>

          {showKeyInput && (
            <div>
              <label htmlFor="quick-anon-key" className="block text-xs font-medium text-slate-600 mb-1">
                Supabase Publishable / Anon Key (Default bawaan sudah terisi)
              </label>
              <input
                id="quick-anon-key"
                type="text"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder={DEFAULT_SUPABASE_ANON_KEY}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-mono text-slate-800 focus:bg-white focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          )}

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
        </form>
      </div>
    </div>
  );
}

/* 6. Supabase Config Modal (accessible anytime) */
interface SupabaseConfigModalProps {
  currentConfig: SupabaseConfigState;
  locallyRemovedCount: number;
  onClose: () => void;
  onSave: (url: string, anonKey: string) => void;
  onReset: () => void;
  onRestoreLocalBuckets: () => void;
}

export function SupabaseConfigModal({
  currentConfig,
  locallyRemovedCount,
  onClose,
  onSave,
  onReset,
  onRestoreLocalBuckets,
}: SupabaseConfigModalProps) {
  const [url, setUrl] = useState(currentConfig.url);
  const [anonKey, setAnonKey] = useState(currentConfig.anonKey || DEFAULT_SUPABASE_ANON_KEY);
  const [error, setError] = useState<string | null>(null);

  const envAvailable = hasEnvSupabaseUrl();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateSupabaseUrl(url);
    if (!validation.valid) {
      setError(validation.error ?? 'URL Supabase tidak valid.');
      return;
    }
    setError(null);
    onSave(validation.normalized, anonKey);
    onClose();
  };

  return (
    <ModalShell title="Konfigurasi Koneksi Supabase" onClose={onClose} maxWidthClass="max-w-lg">
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed flex flex-wrap items-center justify-between gap-2">
          <span>
            Sumber aktif saat ini:{' '}
            <span className="font-semibold text-slate-900">
              {currentConfig.source === 'env'
                ? 'Environment Variable (.env)'
                : currentConfig.source === 'localStorage'
                  ? 'Penyimpanan Browser (localStorage)'
                  : 'Belum dikonfigurasi'}
            </span>
          </span>
          {locallyRemovedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onRestoreLocalBuckets();
                onClose();
              }}
              className="font-medium text-[#0D9488] hover:underline cursor-pointer"
            >
              Pulihkan {locallyRemovedCount} bucket lokal
            </button>
          )}
        </div>

        <div>
          <label htmlFor="modal-supabase-url" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Supabase Project URL
          </label>
          <input
            id="modal-supabase-url"
            type="url"
            autoFocus
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            placeholder="https://project-anda.supabase.co"
            className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="modal-supabase-key" className="block text-xs font-semibold text-slate-700">
              Supabase Publishable / Anon Key
            </label>
            <button
              type="button"
              onClick={() => setAnonKey(DEFAULT_SUPABASE_ANON_KEY)}
              className="text-xs font-medium text-[#0D9488] hover:underline cursor-pointer"
            >
              Gunakan key default
            </button>
          </div>
          <textarea
            id="modal-supabase-key"
            rows={2}
            value={anonKey}
            onChange={(e) => setAnonKey(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-mono text-slate-800 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          {currentConfig.source === 'localStorage' ? (
            <button
              type="button"
              onClick={() => {
                onReset();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{envAvailable ? 'Kembali ke ENV' : 'Hapus Konfigurasi Lokal'}</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#065F46] px-4 py-2 text-sm font-medium text-white hover:bg-[#047857] cursor-pointer"
            >
              Simpan Konfigurasi
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

/* 7. File Preview Modal */
interface FilePreviewModalProps {
  bucketName: string;
  file: StorageFile;
  onClose: () => void;
  onDownload: (file: StorageFile) => void;
}

export function FilePreviewModal({ bucketName, file, onClose, onDownload }: FilePreviewModalProps) {
  const isImage = isPreviewableImage(file.name);
  const isPdf = isPreviewablePdf(file.name);

  const [loading, setLoading] = useState(true);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [directUrl, setDirectUrl] = useState(file.publicUrl);
  const [usedSignedUrl, setUsedSignedUrl] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [embedBlocked, setEmbedBlocked] = useState(false);
  const [viewerMode, setViewerMode] = useState<'object' | 'embed' | 'iframe'>('object');

  useEffect(() => {
    let cancelled = false;
    let activeBlobUrl: string | null = null;

    setLoading(true);
    setObjectUrl(null);
    setDirectUrl(file.publicUrl);
    setUsedSignedUrl(false);
    setErrorMessage(null);
    setEmbedBlocked(false);
    setViewerMode('object');

    void resolveFileForPreview(bucketName, file.fullPath, file.name)
      .then((result) => {
        if (cancelled) return;
        setDirectUrl(result.directUrl);
        setUsedSignedUrl(result.usedSignedUrl);

        if (result.blob) {
          activeBlobUrl = URL.createObjectURL(result.blob);
          setObjectUrl(activeBlobUrl);
        } else {
          setErrorMessage(result.errorMessage ?? 'File tidak dapat dimuat untuk pratinjau.');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat preview file.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
    };
  }, [bucketName, file.fullPath, file.name, file.publicUrl]);

  const showFallbackPanel = !loading && (Boolean(errorMessage) || embedBlocked || !objectUrl);

  return (
    <ModalShell title={file.name} onClose={onClose} maxWidthClass="max-w-4xl">
      <div className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono tabular-nums truncate">
              {formatBytes(file.size)} · {bucketName}/{file.fullPath}
            </span>
            {usedSignedUrl && (
              <span className="font-mono text-[11px] text-amber-700 shrink-0">
                (Signed URL)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka di Tab Baru</span>
            </a>
            <button
              type="button"
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#065F46] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#047857] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh File</span>
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-100 overflow-hidden flex flex-col items-center justify-center min-h-[340px] max-h-[72vh]">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-16 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#0D9488]" />
              <p className="text-sm font-medium text-slate-700">Memuat preview...</p>
              <p className="text-xs text-slate-500 max-w-sm truncate">{file.name}</p>
            </div>
          ) : showFallbackPanel ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center bg-white w-full h-full min-h-[340px]">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <FileWarning className="h-6 w-6" />
              </div>
              <div className="space-y-1 max-w-md">
                <h4 className="font-display text-sm font-semibold text-slate-900">
                  {embedBlocked
                    ? 'Preview PDF Diblokir oleh Sandbox Browser'
                    : 'Pratinjau Tidak Dapat Ditampilkan'}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {errorMessage
                    ? `Detail: ${errorMessage}`
                    : 'Browser membatasi tampilan PDF tersemat di dalam iframe preview ini. Gunakan tombol di bawah untuk membuka dokumen di tab baru atau mengunduhnya langsung.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <a
                  href={directUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#065F46] px-4 py-2 text-xs font-medium text-white hover:bg-[#047857] transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka di Tab Baru</span>
                </a>
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh File</span>
                </button>
              </div>
            </div>
          ) : isImage && objectUrl ? (
            <img
              src={objectUrl}
              alt={file.name}
              referrerPolicy="no-referrer"
              onError={() => setErrorMessage('Gambar gagal ditampilkan oleh browser.')}
              className="max-h-[68vh] w-auto object-contain"
            />
          ) : isPdf && objectUrl ? (
            <div className="w-full flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <span>Tampilan PDF:</span>
                  <div className="inline-flex items-center rounded-md border border-slate-200 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewerMode('object')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        viewerMode === 'object'
                          ? 'bg-emerald-50 text-[#065F46]'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Object
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewerMode('embed')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        viewerMode === 'embed'
                          ? 'bg-emerald-50 text-[#065F46]'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Embed
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewerMode('iframe')}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        viewerMode === 'iframe'
                          ? 'bg-emerald-50 text-[#065F46]'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Iframe Cadangan
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEmbedBlocked(true)}
                  className="font-medium text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
                >
                  Tampilan diblokir Chrome?
                </button>
              </div>

              {viewerMode === 'object' ? (
                <object
                  key={`obj-${objectUrl}`}
                  data={objectUrl}
                  type="application/pdf"
                  aria-label={`Pratinjau ${file.name}`}
                  onError={() => setEmbedBlocked(true)}
                  className="w-full h-[64vh] bg-white"
                >
                  <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center bg-white h-full">
                    <p className="text-sm font-medium text-slate-800">
                      Browser tidak mendukung pratinjau PDF tersemat.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <a
                        href={directUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#065F46] px-4 py-2 text-xs font-medium text-white hover:bg-[#047857] transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Buka di Tab Baru</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onDownload(file)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] transition-colors cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Unduh File</span>
                      </button>
                    </div>
                  </div>
                </object>
              ) : viewerMode === 'embed' ? (
                <embed
                  key={`emb-${objectUrl}`}
                  src={objectUrl}
                  type="application/pdf"
                  onError={() => setEmbedBlocked(true)}
                  className="w-full h-[64vh] bg-white"
                />
              ) : (
                <iframe
                  key={`frm-${objectUrl}`}
                  src={objectUrl}
                  title={`Pratinjau ${file.name}`}
                  onError={() => setEmbedBlocked(true)}
                  className="w-full h-[64vh] bg-white border-0"
                />
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-600 p-6">
              Pratinjau langsung tidak tersedia untuk format ini. Gunakan tombol Unduh File atau Buka di Tab Baru.
            </p>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
