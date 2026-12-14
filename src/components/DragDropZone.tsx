import { Loader2, UploadCloud } from 'lucide-react';
import { useState, type DragEvent } from 'react';

interface DragDropZoneProps {
  bucketName: string;
  currentPath: string;
  uploading: boolean;
  onFilesDropped: (files: File[]) => void;
  onOpenFilePicker: () => void;
}

export function DragDropZone({
  bucketName,
  currentPath,
  uploading,
  onFilesDropped,
  onOpenFilePicker,
}: DragDropZoneProps) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const destinationLabel = currentPath ? `${bucketName}/${currentPath}` : bucketName;

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) setIsDraggingOver(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading && !isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (uploading) return;

    const droppedFiles = Array.from(e.dataTransfer.files);
    if (droppedFiles.length > 0) {
      onFilesDropped(droppedFiles);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => {
        if (!uploading) onOpenFilePicker();
      }}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
          e.preventDefault();
          onOpenFilePicker();
        }
      }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`group rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] ${
        isDraggingOver
          ? 'border-[#0D9488] bg-emerald-50/80'
          : 'border-slate-300 bg-white hover:border-[#0D9488] hover:bg-emerald-50/30'
      }`}
    >
      <div className="mx-auto flex max-w-xl flex-col items-center gap-2">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-lg transition-colors ${
            isDraggingOver
              ? 'bg-[#065F46] text-white'
              : 'bg-emerald-50 text-[#065F46] group-hover:bg-emerald-100'
          }`}
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </div>

        <p className="text-sm font-medium text-slate-800">
          {uploading ? (
            'Sedang mengunggah dokumen ke Supabase Storage...'
          ) : (
            <>
              Seret file ke sini untuk mengunggah ke{' '}
              <span className="font-mono text-[#065F46] font-semibold">{destinationLabel}/</span>
            </>
          )}
        </p>

        <p className="text-xs text-slate-500">
          Atau klik area ini untuk memilih banyak file sekaligus · Format didukung: PDF, DOCX, XLSX, JPG, JPEG, PNG
        </p>
      </div>
    </div>
  );
}
