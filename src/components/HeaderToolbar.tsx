import {
  ChevronRight,
  FolderPlus,
  Home,
  Menu,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface HeaderToolbarProps {
  activeBucket: string | null;
  currentPath: string;
  searchQuery: string;
  isConfigured: boolean;
  isRefreshing: boolean;
  onOpenMobileSidebar: () => void;
  onNavigateBreadcrumb: (targetPath: string) => void;
  onSearchChange: (value: string) => void;
  onOpenNewFolder: () => void;
  onTriggerUploadPicker: () => void;
  onOpenDeleteBucket: () => void;
  onRefresh: () => void;
}

export function HeaderToolbar({
  activeBucket,
  currentPath,
  searchQuery,
  isConfigured,
  isRefreshing,
  onOpenMobileSidebar,
  onNavigateBreadcrumb,
  onSearchChange,
  onOpenNewFolder,
  onTriggerUploadPicker,
  onOpenDeleteBucket,
  onRefresh,
}: HeaderToolbarProps) {
  const pathSegments = currentPath ? currentPath.split('/').filter(Boolean) : [];

  return (
    <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        {/* Left: Mobile Menu + Active Bucket & Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
            aria-label="Buka daftar bucket"
          >
            <Menu className="h-5 w-5" />
          </button>

          {activeBucket ? (
            <nav aria-label="Breadcrumb folder" className="flex items-center flex-wrap gap-1 min-w-0">
              <button
                type="button"
                onClick={() => onNavigateBreadcrumb('')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm sm:text-base font-display font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  pathSegments.length === 0
                    ? 'text-[#065F46] bg-emerald-50'
                    : 'text-slate-800 hover:bg-slate-100 hover:text-[#065F46]'
                }`}
              >
                <Home className="h-4 w-4 text-[#0D9488] shrink-0" />
                <span>{activeBucket}</span>
              </button>

              {pathSegments.map((segment, index) => {
                const targetPath = pathSegments.slice(0, index + 1).join('/');
                const isLast = index === pathSegments.length - 1;
                return (
                  <div key={targetPath} className="flex items-center gap-1 min-w-0">
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    <button
                      type="button"
                      onClick={() => onNavigateBreadcrumb(targetPath)}
                      className={`rounded-md px-2 py-1 text-sm font-medium transition-colors truncate max-w-[180px] sm:max-w-[240px] cursor-pointer ${
                        isLast
                          ? 'text-[#065F46] bg-emerald-50 font-semibold'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                      title={segment}
                    >
                      {segment}
                    </button>
                  </div>
                );
              })}
            </nav>
          ) : (
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-800 truncate">
                {isConfigured ? 'Pilih atau Buat Bucket' : 'Menunggu Konfigurasi Supabase'}
              </h2>
            </div>
          )}
        </div>

        {/* Right: Search + Actions Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Real-time Search */}
          <div className="relative flex-1 sm:flex-initial sm:w-56 md:w-64 min-w-[180px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              disabled={!activeBucket || !isConfigured}
              placeholder="Cari nama..."
              aria-label="Cari nama dokumen di bucket aktif"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                aria-label="Hapus kata kunci pencarian"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Refresh button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={!isConfigured || isRefreshing}
            title="Muat ulang daftar bucket dan file"
            aria-label="Muat ulang"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-[#0D9488]' : ''}`} />
          </button>

          {/* Folder baru */}
          <button
            type="button"
            onClick={onOpenNewFolder}
            disabled={!activeBucket || !isConfigured}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="h-4 w-4 text-[#0D9488] shrink-0" />
            <span>Folder baru</span>
          </button>

          {/* Unggah file */}
          <button
            type="button"
            onClick={onTriggerUploadPicker}
            disabled={!activeBucket || !isConfigured}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#065F46] px-4 py-2 text-sm font-medium text-white hover:bg-[#047857] active:bg-[#064E3B] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>Unggah file</span>
          </button>

          {/* Hapus bucket */}
          <button
            type="button"
            onClick={onOpenDeleteBucket}
            disabled={!activeBucket || !isConfigured}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 hover:border-red-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>Hapus bucket</span>
          </button>
        </div>
      </div>
    </header>
  );
}
