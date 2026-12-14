export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg', 'png'] as const;

export const ALLOWED_ACCEPT_ATTR =
  '.pdf,.docx,.xlsx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg,image/png';

export const DEFAULT_BUCKETS = [
  'bucket-akademik',
  'bucket-dosen',
  'bucket-materi',
  'bucket-administrasi',
  'bucket-arsip',
] as const;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const k = 1024;
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  if (i === 0) return `${Math.round(value)} B`;
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[i]}`;
}

export function formatDateTime(isoString?: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function validateBucketName(rawName: string): { valid: boolean; error?: string; normalized: string } {
  const normalized = rawName.trim().toLowerCase();
  if (!normalized) {
    return { valid: false, error: 'Nama bucket wajib diisi.', normalized };
  }
  if (normalized.length < 3 || normalized.length > 63) {
    return { valid: false, error: 'Nama bucket harus terdiri dari 3 hingga 63 karakter.', normalized };
  }
  if (!/^[a-z0-9-]+$/.test(normalized)) {
    return {
      valid: false,
      error: 'Gunakan hanya huruf kecil (a-z), angka (0-9), dan tanda hubung (-).',
      normalized,
    };
  }
  if (normalized.startsWith('-') || normalized.endsWith('-')) {
    return {
      valid: false,
      error: 'Nama bucket tidak boleh diawali atau diakhiri tanda hubung (-).',
      normalized,
    };
  }
  return { valid: true, normalized };
}

export function validateFolderName(rawName: string): { valid: boolean; error?: string; normalized: string } {
  const normalized = rawName.trim();
  if (!normalized) {
    return { valid: false, error: 'Nama folder wajib diisi.', normalized };
  }
  if (normalized === '.' || normalized === '..' || normalized === '.keep') {
    return { valid: false, error: 'Nama folder tidak diizinkan.', normalized };
  }
  if (/[\\/:*?"<>|]/.test(normalized)) {
    return {
      valid: false,
      error: 'Nama folder tidak boleh mengandung karakter \\ / : * ? " < > |.',
      normalized,
    };
  }
  if (normalized.length > 80) {
    return { valid: false, error: 'Nama folder maksimal 80 karakter.', normalized };
  }
  return { valid: true, normalized };
}

export function getFileExtension(filename: string): string {
  const parts = filename.split('.');
  if (parts.length < 2) return '';
  return parts.pop()?.toLowerCase() ?? '';
}

export function isAllowedAcademicFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}

export function inferMimeType(filename: string): string {
  const ext = getFileExtension(filename);
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    default:
      return 'application/octet-stream';
  }
}

export function getFileTypeLabel(filename: string): string {
  const ext = getFileExtension(filename).toUpperCase();
  return ext || 'FILE';
}

export function isPreviewableImage(filename: string): boolean {
  const ext = getFileExtension(filename);
  return ext === 'jpg' || ext === 'jpeg' || ext === 'png';
}

export function isPreviewablePdf(filename: string): boolean {
  return getFileExtension(filename) === 'pdf';
}
