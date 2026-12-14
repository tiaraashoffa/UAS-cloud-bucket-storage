import { Database, FolderKanban, HardDrive, Layers, Plus, Settings2, X } from 'lucide-react';
import { formatBytes } from '../lib/formatters';
import type { BucketInfo, SupabaseConfigState } from '../types/storage';

interface SidebarProps {
  buckets: BucketInfo[];
  activeBucket: string | null;
  loadingBuckets: boolean;
  initializingDefaults: boolean;
  isConfigured: boolean;
  supabaseConfig: SupabaseConfigState;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketName: string) => void;
  onOpenCreateBucket: () => void;
  onInitDefaultBuckets: () => void;
  onOpenConfigModal: () => void;
}

export function Sidebar({
  buckets,
  activeBucket,
  loadingBuckets,
  initializingDefaults,
  isConfigured,
  supabaseConfig,
  mobileOpen,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
  onInitDefaultBuckets,
  onOpenConfigModal,
}: SidebarProps) {
  const totalBytes = buckets.reduce((sum, bucket) => sum + bucket.totalBytes, 0);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand Title */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#065F46] text-white">
            <HardDrive className="h-4.5 w-4.5" strokeWidth={2} />
          </div>
          <h1 className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
            Bucket Storage
          </h1>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          aria-label="Tutup menu samping"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Sidebar Actions */}
      <div className="px-4 pt-4 pb-3 space-y-2">
        <button
          type="button"
          onClick={onOpenCreateBucket}
          disabled={!isConfigured}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#065F46] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#047857] active:bg-[#064E3B] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Buat bucket</span>
        </button>

        <button
          type="button"
          onClick={onInitDefaultBuckets}
          disabled={!isConfigured || initializingDefaults}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-[#065F46] hover:border-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span>{initializingDefaults ? 'Menginisialisasi...' : 'Inisialisasi 5 Bucket Default'}</span>
        </button>
      </div>

      {/* Bucket List Header */}
      <div className="px-5 pt-2 pb-1.5 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500">Daftar Bucket</span>
        <span className="text-xs font-mono tabular-nums text-slate-400">{buckets.length}</span>
      </div>

      {/* Bucket List */}
      <nav className="flex-1 overflow-y-auto px-3 py-1 space-y-1" aria-label="Daftar bucket penyimpanan">
        {!isConfigured ? (
          <div className="mx-2 my-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 leading-relaxed">
            Hubungkan URL Project Supabase Anda terlebih dahulu untuk melihat dan mengelola bucket.
          </div>
        ) : loadingBuckets && buckets.length === 0 ? (
          <div className="space-y-1.5 px-1 py-1">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="h-10 rounded-lg bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <div className="mx-2 my-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 leading-relaxed">
            Belum ada bucket. Klik <strong className="text-slate-700">Buat bucket</strong> atau{' '}
            <strong className="text-slate-700">Inisialisasi 5 Bucket Default</strong>.
          </div>
        ) : (
          buckets.map((bucket) => {
            const isActive = bucket.name === activeBucket;
            return (
              <button
                key={bucket.id || bucket.name}
                type="button"
                onClick={() => {
                  onSelectBucket(bucket.name);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-emerald-50 text-[#065F46] font-semibold border border-emerald-200'
                    : 'text-slate-700 hover:bg-slate-100/80 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <FolderKanban
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#0D9488]' : 'text-slate-400'}`}
                  />
                  <span className="truncate">{bucket.name}</span>
                </span>
                <span
                  className={`shrink-0 text-xs font-mono tabular-nums ${
                    isActive ? 'text-[#065F46]' : 'text-slate-400'
                  }`}
                >
                  {bucket.fileCount} file
                </span>
              </button>
            );
          })
        )}
      </nav>

      {/* Bottom Summary & Supabase Config Trigger */}
      <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 space-y-2.5">
        <div className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
          <Database className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#0D9488]" />
          <p className="tabular-nums">
            Total terpakai:{' '}
            <span className="font-semibold text-slate-800">{formatBytes(totalBytes)}</span> di{' '}
            <span className="font-semibold text-slate-800">{buckets.length}</span> bucket
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenConfigModal}
          className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-[#065F46] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-1.5 truncate">
            <Settings2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span className="truncate">
              {supabaseConfig.source === 'unconfigured'
                ? 'Atur Koneksi Supabase'
                : 'Koneksi Supabase'}
            </span>
          </span>
          <span className="text-[11px] font-mono text-slate-400 shrink-0">
            {supabaseConfig.source === 'env'
              ? 'ENV'
              : supabaseConfig.source === 'localStorage'
                ? 'Lokal'
                : 'Belum'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[276px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[280px] max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
