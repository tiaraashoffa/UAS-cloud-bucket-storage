import {
  Download,
  ExternalLink,
  Eye,
  File as FileIcon,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  SearchX,
  Trash2,
} from 'lucide-react';
import {
  formatBytes,
  formatDateTime,
  getFileExtension,
  getFileTypeLabel,
  isPreviewableImage,
  isPreviewablePdf,
} from '../lib/formatters';
import type { StorageFile, StorageFolder } from '../types/storage';

interface FileBrowserProps {
  activeBucket: string;
  currentPath: string;
  folders: StorageFolder[];
  files: StorageFile[];
  searchQuery: string;
  loading: boolean;
  deletingPath: string | null;
  onEnterFolder: (folderFullPath: string) => void;
  onPreviewFile: (file: StorageFile) => void;
  onDownloadFile: (file: StorageFile) => void;
  onDeleteFile: (file: StorageFile) => void;
  onDeleteFolder?: (folder: StorageFolder) => void;
}

function renderFileIcon(filename: string) {
  const ext = getFileExtension(filename);
  if (ext === 'pdf') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700">
        <FileText className="h-4.5 w-4.5" />
      </div>
    );
  }
  if (ext === 'docx') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
        <FileText className="h-4.5 w-4.5" />
      </div>
    );
  }
  if (ext === 'xlsx') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#065F46]">
        <FileSpreadsheet className="h-4.5 w-4.5" />
      </div>
    );
  }
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
        <FileImage className="h-4.5 w-4.5" />
      </div>
    );
  }
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
      <FileIcon className="h-4.5 w-4.5" />
    </div>
  );
}

export function FileBrowser({
  activeBucket,
  currentPath,
  folders,
  files,
  searchQuery,
  loading,
  deletingPath,
  onEnterFolder,
  onPreviewFile,
  onDownloadFile,
  onDeleteFile,
  onDeleteFolder,
}: FileBrowserProps) {
  const isSearching = searchQuery.trim().length > 0;

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="flex items-center justify-between px-5 py-3.5">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-slate-100 animate-pulse" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-48 rounded bg-slate-100 animate-pulse" />
                  <div className="h-3 w-28 rounded bg-slate-100 animate-pulse" />
                </div>
              </div>
              <div className="h-8 w-28 rounded bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isSearching && files.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
          <SearchX className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-medium text-slate-800">
          Tidak ada dokumen yang cocok dengan "{searchQuery.trim()}"
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Pencarian memeriksa seluruh file di dalam bucket {activeBucket} termasuk semua subfolder.
        </p>
      </div>
    );
  }

  if (!isSearching && folders.length === 0 && files.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-[#065F46]">
          <FolderOpen className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-medium text-slate-800">
          Folder ini kosong. Unggah file atau buat folder baru.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Lokasi aktif: <span className="font-mono">{activeBucket}/{currentPath ? `${currentPath}/` : ''}</span>
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Sub-header info bar */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-2.5 text-xs text-slate-500">
        <span>
          {isSearching
            ? `Hasil pencarian "${searchQuery.trim()}" di ${activeBucket}`
            : 'Isi Direktori'}
        </span>
        <span className="font-mono tabular-nums">
          {!isSearching && `${folders.length} folder · `}
          {files.length} file
        </span>
      </div>

      {/* Table Header on Desktop */}
      <div className="hidden md:grid md:grid-cols-12 gap-4 border-b border-slate-100 px-5 py-2.5 text-xs font-semibold text-slate-500">
        <div className="col-span-5">Nama</div>
        <div className="col-span-2 text-right">Ukuran</div>
        <div className="col-span-3">Tanggal Unggah</div>
        <div className="col-span-2 text-right">Aksi</div>
      </div>

      <div className="divide-y divide-slate-100">
        {/* Folders First (hidden when searching files recursively) */}
        {!isSearching &&
          folders.map((folder) => {
            const isDeleting = deletingPath === folder.fullPath;
            return (
              <div
                key={folder.fullPath}
                className="group grid grid-cols-1 md:grid-cols-12 items-center gap-3 md:gap-4 px-5 py-3 hover:bg-emerald-50/40 transition-colors"
              >
                <div className="md:col-span-5 flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onEnterFolder(folder.fullPath)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:underline"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#065F46] group-hover:bg-[#065F46] group-hover:text-white transition-colors">
                      <Folder className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate group-hover:text-[#065F46]">
                        {folder.name}
                      </p>
                      <p className="text-xs text-slate-400">Folder</p>
                    </div>
                  </button>
                </div>

                <div className="hidden md:block md:col-span-2 text-right text-xs font-mono tabular-nums text-slate-400">
                  —
                </div>

                <div className="hidden md:block md:col-span-3 text-xs text-slate-400">
                  —
                </div>

                <div className="md:col-span-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onEnterFolder(folder.fullPath)}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Buka
                  </button>
                  {onDeleteFolder && (
                    <button
                      type="button"
                      onClick={() => onDeleteFolder(folder)}
                      disabled={isDeleting}
                      title="Hapus folder"
                      aria-label={`Hapus folder ${folder.name}`}
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

        {/* Files List */}
        {files.map((file) => {
          const isDeleting = deletingPath === file.fullPath;
          const canInlinePreview = isPreviewableImage(file.name) || isPreviewablePdf(file.name);

          return (
            <div
              key={file.fullPath}
              className="grid grid-cols-1 md:grid-cols-12 items-center gap-3 md:gap-4 px-5 py-3 hover:bg-slate-50/90 transition-colors"
            >
              {/* Name & Type/Path metadata (unboxed text with · separators) */}
              <div className="md:col-span-5 flex items-center gap-3 min-w-0">
                {renderFileIcon(file.name)}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate" title={file.name}>
                    {file.name}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
                    <span className="font-mono">{getFileTypeLabel(file.name)}</span>
                    {isSearching && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => onEnterFolder(file.folderPath)}
                          className="truncate text-[#0D9488] hover:underline cursor-pointer"
                          title={`Buka folder ${file.folderPath || 'root'}`}
                        >
                          {file.folderPath ? `${activeBucket}/${file.folderPath}` : activeBucket}
                        </button>
                      </>
                    )}
                    <span className="md:hidden" aria-hidden="true">·</span>
                    <span className="md:hidden font-mono tabular-nums">{formatBytes(file.size)}</span>
                  </div>
                </div>
              </div>

              {/* Size */}
              <div className="hidden md:block md:col-span-2 text-right text-xs font-mono tabular-nums text-slate-600">
                {formatBytes(file.size)}
              </div>

              {/* Date */}
              <div className="hidden md:block md:col-span-3 text-xs tabular-nums text-slate-500">
                {formatDateTime(file.createdAt || file.updatedAt)}
              </div>

              {/* Actions: Lihat/Unduh & Hapus file */}
              <div className="md:col-span-2 flex items-center justify-end gap-1.5 flex-wrap md:flex-nowrap">
                {canInlinePreview ? (
                  <button
                    type="button"
                    onClick={() => onPreviewFile(file)}
                    title="Lihat dokumen"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Lihat</span>
                  </button>
                ) : (
                  <a
                    href={file.publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Buka Public URL di tab baru"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Lihat</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => onDownloadFile(file)}
                  title="Unduh file"
                  aria-label={`Unduh ${file.name}`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="md:hidden xl:inline">Unduh</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteFile(file)}
                  disabled={isDeleting}
                  title="Hapus file"
                  aria-label={`Hapus ${file.name}`}
                  className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
