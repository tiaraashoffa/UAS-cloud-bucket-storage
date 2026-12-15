import { FolderKanban, Layers, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { DragDropZone } from './components/DragDropZone';
import { FileBrowser } from './components/FileBrowser';
import { HeaderToolbar } from './components/HeaderToolbar';
import {
  ConfirmDeleteBucketModal,
  ConfirmDeleteItemModal,
  CreateBucketModal,
  CreateFolderModal,
  FilePreviewModal,
  SupabaseConfigModal,
  SupabaseQuickSetupBar,
} from './components/Modals';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { ALLOWED_ACCEPT_ATTR } from './lib/formatters';
import {
  addLocallyRemovedBucket,
  clearAllLocallyRemovedBuckets,
  createFolderPlaceholder,
  createPublicBucket,
  deleteStorageFile,
  deleteStorageFolder,
  downloadStorageFile,
  emptyAndDeleteBucket,
  getLocallyRemovedBuckets,
  initializeDefaultBuckets,
  listBucketsWithStats,
  listFolderContents,
  searchFilesInBucket,
  uploadAcademicFiles,
} from './lib/storageService';
import {
  clearLocalSupabaseConfig,
  getSupabaseConfig,
  saveSupabaseConfigToStorage,
} from './lib/supabase';
import type {
  BucketInfo,
  StorageFile,
  StorageFolder,
  SupabaseConfigState,
  ToastMessage,
  ToastType,
} from './types/storage';

export default function App() {
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfigState>(() => getSupabaseConfig());
  const isConfigured = Boolean(supabaseConfig.url);

  const [buckets, setBuckets] = useState<BucketInfo[]>([]);
  const [activeBucket, setActiveBucket] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState('');

  const [folders, setFolders] = useState<StorageFolder[]>([]);
  const [files, setFiles] = useState<StorageFile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [loadingBuckets, setLoadingBuckets] = useState(false);
  const [loadingContents, setLoadingContents] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [initializingDefaults, setInitializingDefaults] = useState(false);
  const [mutatingModal, setMutatingModal] = useState(false);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showCreateBucketModal, setShowCreateBucketModal] = useState(false);
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [showDeleteBucketModal, setShowDeleteBucketModal] = useState(false);
  const [deleteBucketPermissionDetail, setDeleteBucketPermissionDetail] = useState<string | null>(null);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [deleteItemTarget, setDeleteItemTarget] = useState<StorageFile | StorageFolder | null>(null);
  const [previewFile, setPreviewFile] = useState<StorageFile | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeBucketRef = useRef<string | null>(null);
  const searchToastRef = useRef<string>('');

  activeBucketRef.current = activeBucket;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastType, title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast],
  );

  const fetchBuckets = useCallback(
    async (preferredBucket?: string | null) => {
      if (!isConfigured) {
        setBuckets([]);
        setActiveBucket(null);
        return;
      }

      setLoadingBuckets(true);
      try {
        const result = await listBucketsWithStats();
        setBuckets(result);

        const targetCandidate =
          preferredBucket !== undefined ? preferredBucket : activeBucketRef.current;

        if (targetCandidate && result.some((b) => b.name === targetCandidate)) {
          setActiveBucket(targetCandidate);
        } else if (result.length > 0) {
          setActiveBucket(result[0].name);
          setCurrentPath('');
        } else {
          setActiveBucket(null);
          setCurrentPath('');
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal terhubung ke Supabase Storage.';
        pushToast('error', 'Gagal memuat bucket', message);
      } finally {
        setLoadingBuckets(false);
      }
    },
    [isConfigured, pushToast],
  );

  const fetchDirectoryOrSearch = useCallback(
    async (bucket: string, path: string, query: string) => {
      if (!isConfigured) return;
      setLoadingContents(true);
      try {
        const trimmedQuery = query.trim();
        if (trimmedQuery) {
          const matchedFiles = await searchFilesInBucket(bucket, trimmedQuery);
          setFolders([]);
          setFiles(matchedFiles);
          if (searchToastRef.current !== `${bucket}:${trimmedQuery}`) {
            searchToastRef.current = `${bucket}:${trimmedQuery}`;
            if (matchedFiles.length === 0) {
              pushToast('info', 'Pencarian selesai', `Tidak ditemukan file "${trimmedQuery}" di ${bucket}.`);
            }
          }
        } else {
          searchToastRef.current = '';
          const result = await listFolderContents(bucket, path);
          setFolders(result.folders);
          setFiles(result.files);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat membaca direktori.';
        pushToast('error', 'Gagal memuat isi folder', message);
      } finally {
        setLoadingContents(false);
      }
    },
    [isConfigured, pushToast],
  );

  useEffect(() => {
    if (isConfigured) {
      void fetchBuckets();
    } else {
      setBuckets([]);
      setActiveBucket(null);
      setFolders([]);
      setFiles([]);
    }
  }, [isConfigured, supabaseConfig.url, supabaseConfig.anonKey, fetchBuckets]);

  useEffect(() => {
    if (!isConfigured || !activeBucket) {
      setFolders([]);
      setFiles([]);
      return;
    }

    const delay = searchQuery.trim() ? 260 : 0;
    const timer = setTimeout(() => {
      void fetchDirectoryOrSearch(activeBucket, currentPath, searchQuery);
    }, delay);

    return () => clearTimeout(timer);
  }, [isConfigured, activeBucket, currentPath, searchQuery, fetchDirectoryOrSearch]);

  const handleSaveSupabaseConfig = (url: string, anonKey: string) => {
    saveSupabaseConfigToStorage(url, anonKey);
    const updated = getSupabaseConfig();
    setSupabaseConfig(updated);
    pushToast('success', 'Konfigurasi Supabase disimpan', `Terhubung ke ${updated.url}`);
  };

  const handleResetSupabaseConfig = () => {
    clearLocalSupabaseConfig();
    const updated = getSupabaseConfig();
    setSupabaseConfig(updated);
    pushToast('info', 'Konfigurasi lokal dihapus', 'Aplikasi kembali ke pengaturan bawaan.');
  };

  const handleSelectBucket = (bucketName: string) => {
    if (bucketName === activeBucket) {
      setCurrentPath('');
      setSearchQuery('');
      return;
    }
    setActiveBucket(bucketName);
    setCurrentPath('');
    setSearchQuery('');
  };

  const handleCreateBucket = async (bucketName: string) => {
    setMutatingModal(true);
    try {
      await createPublicBucket(bucketName);
      setShowCreateBucketModal(false);
      setCurrentPath('');
      setSearchQuery('');
      await fetchBuckets(bucketName);
      pushToast('success', 'Bucket berhasil dibuat', `Bucket publik "${bucketName}" siap digunakan.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membuat bucket.';
      pushToast('error', 'Gagal membuat bucket', message);
    } finally {
      setMutatingModal(false);
    }
  };

  const handleInitDefaultBuckets = async () => {
    setInitializingDefaults(true);
    try {
      const result = await initializeDefaultBuckets();
      await fetchBuckets(activeBucket ?? 'bucket-akademik');

      if (result.errors.length > 0) {
        pushToast(
          'error',
          'Sebagian bucket gagal dibuat',
          result.errors.map((e) => `${e.name}: ${e.message}`).join('; '),
        );
      } else if (result.created.length > 0) {
        pushToast(
          'success',
          `${result.created.length} bucket default berhasil dibuat`,
          result.created.join(', '),
        );
      } else {
        pushToast(
          'info',
          'Semua bucket default sudah tersedia',
          '5 bucket institusi sudah ada di Supabase Storage Anda.',
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menginisialisasi bucket default.';
      pushToast('error', 'Inisialisasi gagal', message);
    } finally {
      setInitializingDefaults(false);
    }
  };

  const handleCreateFolder = async (folderName: string) => {
    if (!activeBucket) return;
    setMutatingModal(true);
    try {
      await createFolderPlaceholder(activeBucket, currentPath, folderName);
      setShowCreateFolderModal(false);
      setSearchQuery('');
      await fetchDirectoryOrSearch(activeBucket, currentPath, '');
      pushToast('success', 'Folder baru dibuat', `Folder "${folderName}" ditambahkan.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membuat folder.';
      pushToast('error', 'Gagal membuat folder', message);
    } finally {
      setMutatingModal(false);
    }
  };

  const handleUploadFiles = async (selectedFiles: File[]) => {
    if (!activeBucket || selectedFiles.length === 0) return;
    setUploading(true);
    try {
      const result = await uploadAcademicFiles(activeBucket, currentPath, selectedFiles);

      if (result.uploaded.length > 0) {
        pushToast(
          'success',
          `${result.uploaded.length} file berhasil diunggah`,
          result.uploaded.length === 1
            ? result.uploaded[0]
            : `${result.uploaded.slice(0, 2).join(', ')}${result.uploaded.length > 2 ? ` dan ${result.uploaded.length - 2} lainnya` : ''}`,
        );
      }

      if (result.rejected.length > 0) {
        pushToast(
          'error',
          `${result.rejected.length} file ditolak/gagal`,
          result.rejected.map((r) => `${r.name} (${r.reason})`).slice(0, 2).join(' | '),
        );
      }

      await Promise.all([
        fetchDirectoryOrSearch(activeBucket, currentPath, searchQuery),
        fetchBuckets(activeBucket),
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengunggah file.';
      pushToast('error', 'Unggah gagal', message);
    } finally {
      setUploading(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (picked.length > 0) {
      void handleUploadFiles(picked);
    }
  };

  const handleDeleteBucket = async () => {
    if (!activeBucket || mutatingModal) return;
    const targetBucket = activeBucket;
    setMutatingModal(true);
    try {
      const result = await emptyAndDeleteBucket(targetBucket);

      if (result.status === 'deleted_remote') {
        setShowDeleteBucketModal(false);
        setDeleteBucketPermissionDetail(null);
        setCurrentPath('');
        setSearchQuery('');
        await fetchBuckets(null);
        pushToast(
          'success',
          'Bucket dihapus',
          `Bucket "${targetBucket}" (${result.removedFilesCount} item) telah dikosongkan dan dihapus.`,
        );
        return;
      }

      // Pembatasan role/permission Supabase saat deleteBucket via publishable key
      setDeleteBucketPermissionDetail(result.errorDetail ?? 'Access denied: Invalid role');
      pushToast(
        'info',
        'Penghapusan bucket dibatasi oleh Supabase',
        'Penghapusan bucket langsung via publishable key dibatasi oleh Supabase. Anda dapat menghapusnya dari tampilan lokal.',
      );

      // Segarkan isi & ringkasan kapasitas bila file di dalam bucket berhasil dikosongkan
      await Promise.all([
        fetchDirectoryOrSearch(targetBucket, currentPath, searchQuery),
        fetchBuckets(targetBucket),
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus bucket.';
      pushToast('error', 'Gagal menghapus bucket', message);
    } finally {
      setMutatingModal(false);
    }
  };

  const handleConfirmLocalRemoveBucket = () => {
    if (!activeBucket) return;
    const targetBucket = activeBucket;
    addLocallyRemovedBucket(targetBucket);

    const remainingBuckets = buckets.filter((b) => b.name !== targetBucket);
    setBuckets(remainingBuckets);
    setActiveBucket(remainingBuckets.length > 0 ? remainingBuckets[0].name : null);
    setCurrentPath('');
    setSearchQuery('');
    setFolders([]);
    setFiles([]);
    setShowDeleteBucketModal(false);
    setDeleteBucketPermissionDetail(null);

    pushToast(
      'success',
      'Bucket dihapus dari tampilan lokal',
      `Bucket "${targetBucket}" dihapus dari daftar lokal dan kapasitas sidebar telah diperbarui.`,
    );
  };

  const handleRestoreLocalBuckets = () => {
    clearAllLocallyRemovedBuckets();
    pushToast('info', 'Bucket lokal dipulihkan', 'Memuat ulang daftar bucket dari Supabase Storage.');
    void fetchBuckets(activeBucket);
  };

  const handleConfirmDeleteItem = async () => {
    if (!activeBucket || !deleteItemTarget) return;
    setMutatingModal(true);
    setDeletingPath(deleteItemTarget.fullPath);
    try {
      if (deleteItemTarget.kind === 'folder') {
        await deleteStorageFolder(activeBucket, deleteItemTarget.fullPath);
        pushToast('success', 'Folder dihapus', `Folder "${deleteItemTarget.name}" telah dihapus.`);
      } else {
        await deleteStorageFile(activeBucket, deleteItemTarget.fullPath);
        pushToast('success', 'File dihapus', `Dokumen "${deleteItemTarget.name}" telah dihapus.`);
      }
      setDeleteItemTarget(null);
      await Promise.all([
        fetchDirectoryOrSearch(activeBucket, currentPath, searchQuery),
        fetchBuckets(activeBucket),
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus item.';
      pushToast('error', 'Penghapusan gagal', message);
    } finally {
      setDeletingPath(null);
      setMutatingModal(false);
    }
  };

  const handleDownload = async (file: StorageFile) => {
    if (!activeBucket) return;
    try {
      await downloadStorageFile(activeBucket, file.fullPath, file.publicUrl, file.name);
      pushToast('success', 'Mengunduh dokumen', file.name);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengunduh file.';
      pushToast('error', 'Unduhan gagal', message);
    }
  };

  const handleRefresh = () => {
    if (!isConfigured) return;
    void fetchBuckets(activeBucket);
    if (activeBucket) {
      void fetchDirectoryOrSearch(activeBucket, currentPath, searchQuery);
    }
  };

  const activeBucketInfo = buckets.find((b) => b.name === activeBucket);

  return (
    <div className="min-h-screen flex bg-[#F3F4F6] text-slate-900">
      {/* Hidden multi-file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ALLOWED_ACCEPT_ATTR}
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Left Sidebar */}
      <Sidebar
        buckets={buckets}
        activeBucket={activeBucket}
        loadingBuckets={loadingBuckets}
        initializingDefaults={initializingDefaults}
        isConfigured={isConfigured}
        supabaseConfig={supabaseConfig}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setShowCreateBucketModal(true)}
        onInitDefaultBuckets={handleInitDefaultBuckets}
        onOpenConfigModal={() => setShowConfigModal(true)}
      />

      {/* Right Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <HeaderToolbar
          activeBucket={activeBucket}
          currentPath={currentPath}
          searchQuery={searchQuery}
          isConfigured={isConfigured}
          isRefreshing={loadingBuckets || loadingContents}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onNavigateBreadcrumb={(targetPath) => {
            setCurrentPath(targetPath);
            setSearchQuery('');
          }}
          onSearchChange={setSearchQuery}
          onOpenNewFolder={() => setShowCreateFolderModal(true)}
          onTriggerUploadPicker={() => fileInputRef.current?.click()}
          onOpenDeleteBucket={() => {
            setDeleteBucketPermissionDetail(null);
            setShowDeleteBucketModal(true);
          }}
          onRefresh={handleRefresh}
        />

        <main className="flex-1 p-4 sm:p-6 space-y-5 max-w-[1320px] w-full mx-auto">
          {/* Quick Setup Bar when VITE_SUPABASE_URL is not configured */}
          {!isConfigured && (
            <SupabaseQuickSetupBar
              initialKey={supabaseConfig.anonKey}
              onSave={handleSaveSupabaseConfig}
            />
          )}

          {!isConfigured ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#065F46]">
                <FolderKanban className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-base font-semibold text-slate-900">
                Hubungkan Project Supabase untuk Memulai
              </h2>
              <p className="mt-1.5 mx-auto max-w-md text-xs text-slate-500 leading-relaxed">
                Masukkan Supabase Project URL pada panel konfigurasi cepat di atas. API key publik default sudah disiapkan secara otomatis.
              </p>
            </div>
          ) : !activeBucket ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#065F46]">
                <FolderKanban className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-base font-semibold text-slate-900">
                Belum Ada Bucket Penyimpanan
              </h2>
              <p className="mt-1.5 mx-auto max-w-md text-xs text-slate-500 leading-relaxed">
                Buat bucket baru atau inisialisasi 5 bucket default institusi pendidikan (akademik, dosen, materi, administrasi, dan arsip).
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateBucketModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#065F46] px-4 py-2 text-sm font-medium text-white hover:bg-[#047857] transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Buat bucket</span>
                </button>
                <button
                  type="button"
                  onClick={handleInitDefaultBuckets}
                  disabled={initializingDefaults}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Layers className="h-4 w-4 text-[#0D9488]" />
                  <span>
                    {initializingDefaults ? 'Menginisialisasi...' : 'Inisialisasi 5 Bucket Default'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <DragDropZone
                bucketName={activeBucket}
                currentPath={currentPath}
                uploading={uploading}
                onFilesDropped={(dropped) => void handleUploadFiles(dropped)}
                onOpenFilePicker={() => fileInputRef.current?.click()}
              />

              <FileBrowser
                activeBucket={activeBucket}
                currentPath={currentPath}
                folders={folders}
                files={files}
                searchQuery={searchQuery}
                loading={loadingContents}
                deletingPath={deletingPath}
                onEnterFolder={(targetPath) => {
                  setCurrentPath(targetPath);
                  setSearchQuery('');
                }}
                onPreviewFile={(file) => setPreviewFile(file)}
                onDownloadFile={(file) => void handleDownload(file)}
                onDeleteFile={(file) => setDeleteItemTarget(file)}
                onDeleteFolder={(folder) => setDeleteItemTarget(folder)}
              />
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      {showCreateBucketModal && (
        <CreateBucketModal
          submitting={mutatingModal}
          onClose={() => setShowCreateBucketModal(false)}
          onSubmit={handleCreateBucket}
        />
      )}

      {showCreateFolderModal && activeBucket && (
        <CreateFolderModal
          bucketName={activeBucket}
          currentPath={currentPath}
          submitting={mutatingModal}
          onClose={() => setShowCreateFolderModal(false)}
          onSubmit={handleCreateFolder}
        />
      )}

      {showDeleteBucketModal && activeBucket && (
        <ConfirmDeleteBucketModal
          bucketName={activeBucket}
          fileCount={activeBucketInfo?.fileCount ?? 0}
          submitting={mutatingModal}
          permissionBlockedDetail={deleteBucketPermissionDetail}
          onClose={() => {
            setShowDeleteBucketModal(false);
            setDeleteBucketPermissionDetail(null);
          }}
          onConfirm={handleDeleteBucket}
          onConfirmLocalRemove={handleConfirmLocalRemoveBucket}
        />
      )}

      {deleteItemTarget && (
        <ConfirmDeleteItemModal
          target={deleteItemTarget}
          submitting={mutatingModal}
          onClose={() => setDeleteItemTarget(null)}
          onConfirm={handleConfirmDeleteItem}
        />
      )}

      {showConfigModal && (
        <SupabaseConfigModal
          currentConfig={supabaseConfig}
          locallyRemovedCount={getLocallyRemovedBuckets().length}
          onClose={() => setShowConfigModal(false)}
          onSave={handleSaveSupabaseConfig}
          onReset={handleResetSupabaseConfig}
          onRestoreLocalBuckets={handleRestoreLocalBuckets}
        />
      )}

      {previewFile && activeBucket && (
        <FilePreviewModal
          bucketName={activeBucket}
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onDownload={(file) => void handleDownload(file)}
        />
      )}

      {/* Toasts */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
