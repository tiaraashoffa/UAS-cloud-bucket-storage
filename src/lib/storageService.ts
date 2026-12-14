import type { SupabaseClient } from '@supabase/supabase-js';
import type { BucketInfo, StorageFile, StorageFolder } from '../types/storage';
import { DEFAULT_BUCKETS, inferMimeType, isAllowedAcademicFile } from './formatters';
import { getSupabaseClient } from './supabase';

const INTERNAL_PLACEHOLDER_FILES = new Set(['.keep', '.emptyFolderPlaceholder']);

function requireClient(): SupabaseClient {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Konfigurasi URL Project Supabase belum diatur.');
  }
  return client;
}

interface RawListEntry {
  name: string;
  id: string | null;
  created_at?: string;
  updated_at?: string;
  metadata?: {
    size?: number;
    mimetype?: string;
  } | null;
}

async function listDirectoryRaw(
  client: SupabaseClient,
  bucketName: string,
  prefix: string,
): Promise<RawListEntry[]> {
  const allEntries: RawListEntry[] = [];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const { data, error } = await client.storage.from(bucketName).list(prefix, {
      limit: pageSize,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });

    if (error) {
      throw new Error(error.message);
    }

    const batch = (data ?? []) as RawListEntry[];
    allEntries.push(...batch);

    if (batch.length < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return allEntries;
}

async function walkBucketFiles(
  client: SupabaseClient,
  bucketName: string,
  prefix = '',
  includeInternal = false,
): Promise<{
  files: Array<{
    id: string;
    name: string;
    fullPath: string;
    folderPath: string;
    size: number;
    mimeType: string;
    createdAt: string;
    updatedAt: string;
  }>;
}> {
  const entries = await listDirectoryRaw(client, bucketName, prefix);
  const files: Array<{
    id: string;
    name: string;
    fullPath: string;
    folderPath: string;
    size: number;
    mimeType: string;
    createdAt: string;
    updatedAt: string;
  }> = [];

  const subFolders: string[] = [];

  for (const entry of entries) {
    const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id === null) {
      subFolders.push(fullPath);
    } else {
      if (!includeInternal && INTERNAL_PLACEHOLDER_FILES.has(entry.name)) {
        continue;
      }
      files.push({
        id: entry.id,
        name: entry.name,
        fullPath,
        folderPath: prefix,
        size: Number(entry.metadata?.size ?? 0),
        mimeType: entry.metadata?.mimetype ?? inferMimeType(entry.name),
        createdAt: entry.created_at ?? '',
        updatedAt: entry.updated_at ?? entry.created_at ?? '',
      });
    }
  }

  if (subFolders.length > 0) {
    const nestedResults = await Promise.all(
      subFolders.map((subPrefix) => walkBucketFiles(client, bucketName, subPrefix, includeInternal)),
    );
    for (const nested of nestedResults) {
      files.push(...nested.files);
    }
  }

  return { files };
}

export async function listBucketsWithStats(): Promise<BucketInfo[]> {
  const client = requireClient();
  const { data: buckets, error } = await client.storage.listBuckets();

  if (error) {
    throw new Error(`Gagal memuat daftar bucket: ${error.message}`);
  }

  const list = buckets ?? [];

  const enriched = await Promise.all(
    list.map(async (bucket) => {
      try {
        const { files } = await walkBucketFiles(client, bucket.name, '', false);
        const totalBytes = files.reduce((acc, file) => acc + file.size, 0);
        return {
          id: bucket.id,
          name: bucket.name,
          public: Boolean(bucket.public),
          createdAt: bucket.created_at,
          updatedAt: bucket.updated_at,
          fileCount: files.length,
          totalBytes,
        };
      } catch {
        return {
          id: bucket.id,
          name: bucket.name,
          public: Boolean(bucket.public),
          createdAt: bucket.created_at,
          updatedAt: bucket.updated_at,
          fileCount: 0,
          totalBytes: 0,
        };
      }
    }),
  );

  return enriched.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createPublicBucket(bucketName: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.storage.createBucket(bucketName, {
    public: true,
  });

  if (error) {
    throw new Error(`Gagal membuat bucket "${bucketName}": ${error.message}`);
  }
}

export interface InitDefaultBucketsResult {
  created: string[];
  existing: string[];
  errors: Array<{ name: string; message: string }>;
}

export async function initializeDefaultBuckets(): Promise<InitDefaultBucketsResult> {
  const client = requireClient();
  const { data: existingBuckets, error: listError } = await client.storage.listBuckets();
  if (listError) {
    throw new Error(`Gagal memeriksa bucket yang ada: ${listError.message}`);
  }

  const existingSet = new Set((existingBuckets ?? []).map((b) => b.name));
  const created: string[] = [];
  const existing: string[] = [];
  const errors: Array<{ name: string; message: string }> = [];

  for (const name of DEFAULT_BUCKETS) {
    if (existingSet.has(name)) {
      existing.push(name);
      continue;
    }

    const { error } = await client.storage.createBucket(name, { public: true });
    if (error) {
      if (error.message.toLowerCase().includes('already exists')) {
        existing.push(name);
      } else {
        errors.push({ name, message: error.message });
      }
    } else {
      created.push(name);
    }
  }

  return { created, existing, errors };
}

export async function listFolderContents(
  bucketName: string,
  prefix: string,
): Promise<{ folders: StorageFolder[]; files: StorageFile[] }> {
  const client = requireClient();
  const entries = await listDirectoryRaw(client, bucketName, prefix);

  const folders: StorageFolder[] = [];
  const files: StorageFile[] = [];

  for (const entry of entries) {
    const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id === null) {
      folders.push({
        kind: 'folder',
        name: entry.name,
        fullPath,
      });
    } else {
      if (INTERNAL_PLACEHOLDER_FILES.has(entry.name)) {
        continue;
      }
      const { data: urlData } = client.storage.from(bucketName).getPublicUrl(fullPath);
      files.push({
        kind: 'file',
        id: entry.id,
        name: entry.name,
        fullPath,
        folderPath: prefix,
        size: Number(entry.metadata?.size ?? 0),
        mimeType: entry.metadata?.mimetype ?? inferMimeType(entry.name),
        createdAt: entry.created_at ?? '',
        updatedAt: entry.updated_at ?? entry.created_at ?? '',
        publicUrl: urlData.publicUrl,
      });
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));

  return { folders, files };
}

export async function searchFilesInBucket(bucketName: string, query: string): Promise<StorageFile[]> {
  const client = requireClient();
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  const { files } = await walkBucketFiles(client, bucketName, '', false);

  return files
    .filter((file) => file.name.toLowerCase().includes(normalizedQuery))
    .map((file) => {
      const { data: urlData } = client.storage.from(bucketName).getPublicUrl(file.fullPath);
      return {
        kind: 'file' as const,
        id: file.id,
        name: file.name,
        fullPath: file.fullPath,
        folderPath: file.folderPath,
        size: file.size,
        mimeType: file.mimeType,
        createdAt: file.createdAt,
        updatedAt: file.updatedAt,
        publicUrl: urlData.publicUrl,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createFolderPlaceholder(
  bucketName: string,
  prefix: string,
  folderName: string,
): Promise<string> {
  const client = requireClient();
  const cleanFolder = folderName.trim();
  const targetFolder = prefix ? `${prefix}/${cleanFolder}` : cleanFolder;
  const keepPath = `${targetFolder}/.keep`;

  const placeholderBlob = new Blob([''], { type: 'text/plain' });
  const { error } = await client.storage.from(bucketName).upload(keepPath, placeholderBlob, {
    upsert: true,
    contentType: 'text/plain',
  });

  if (error) {
    throw new Error(`Gagal membuat folder "${cleanFolder}": ${error.message}`);
  }

  return targetFolder;
}

export interface UploadBatchResult {
  uploaded: string[];
  rejected: Array<{ name: string; reason: string }>;
}

export async function uploadAcademicFiles(
  bucketName: string,
  prefix: string,
  fileList: File[],
): Promise<UploadBatchResult> {
  const client = requireClient();
  const uploaded: string[] = [];
  const rejected: Array<{ name: string; reason: string }> = [];

  for (const file of fileList) {
    if (!isAllowedAcademicFile(file)) {
      rejected.push({
        name: file.name,
        reason: 'Format tidak didukung. Hanya PDF, DOCX, XLSX, JPG, JPEG, atau PNG.',
      });
      continue;
    }

    const cleanFileName = file.name.trim().replace(/[/\\]/g, '_');
    const targetPath = prefix ? `${prefix}/${cleanFileName}` : cleanFileName;
    const contentType = file.type || inferMimeType(cleanFileName);

    const { error } = await client.storage.from(bucketName).upload(targetPath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType,
    });

    if (error) {
      rejected.push({ name: file.name, reason: error.message });
    } else {
      uploaded.push(cleanFileName);
    }
  }

  return { uploaded, rejected };
}

export async function deleteStorageFile(bucketName: string, fullPath: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.storage.from(bucketName).remove([fullPath]);
  if (error) {
    throw new Error(`Gagal menghapus file: ${error.message}`);
  }
}

export async function deleteStorageFolder(bucketName: string, folderPath: string): Promise<number> {
  const client = requireClient();
  const { files } = await walkBucketFiles(client, bucketName, folderPath, true);
  if (files.length === 0) return 0;

  const paths = files.map((f) => f.fullPath);
  for (let i = 0; i < paths.length; i += 100) {
    const chunk = paths.slice(i, i + 100);
    const { error } = await client.storage.from(bucketName).remove(chunk);
    if (error) {
      throw new Error(`Gagal menghapus isi folder: ${error.message}`);
    }
  }
  return paths.length;
}

export async function emptyAndDeleteBucket(bucketName: string): Promise<void> {
  const client = requireClient();

  const { files } = await walkBucketFiles(client, bucketName, '', true);
  const paths = files.map((f) => f.fullPath);

  if (paths.length > 0) {
    for (let i = 0; i < paths.length; i += 100) {
      const chunk = paths.slice(i, i + 100);
      const { error: removeError } = await client.storage.from(bucketName).remove(chunk);
      if (removeError) {
        throw new Error(`Gagal mengosongkan file di bucket: ${removeError.message}`);
      }
    }
  }

  const { error: emptyError } = await client.storage.emptyBucket(bucketName);
  if (emptyError && !emptyError.message.toLowerCase().includes('empty')) {
    throw new Error(`Gagal mengosongkan bucket "${bucketName}": ${emptyError.message}`);
  }

  const { error: deleteError } = await client.storage.deleteBucket(bucketName);
  if (deleteError) {
    throw new Error(`Gagal menghapus bucket "${bucketName}": ${deleteError.message}`);
  }
}

export interface ResolvedFilePreview {
  blob: Blob | null;
  directUrl: string;
  usedSignedUrl: boolean;
  errorMessage?: string;
}

function normalizePreviewBlob(rawBlob: Blob, filename: string): Blob {
  const expectedMime = inferMimeType(filename);
  if (filename.toLowerCase().endsWith('.pdf')) {
    return new Blob([rawBlob], { type: 'application/pdf' });
  }
  if (!rawBlob.type || rawBlob.type === 'application/octet-stream') {
    return new Blob([rawBlob], { type: expectedMime });
  }
  return rawBlob;
}

export async function resolveFileForPreview(
  bucketName: string,
  fullPath: string,
  filename: string,
): Promise<ResolvedFilePreview> {
  const client = requireClient();
  const { data: urlData } = client.storage.from(bucketName).getPublicUrl(fullPath);
  const publicUrl = urlData.publicUrl;

  let lastError = '';

  // 1. Prioritaskan Supabase Storage .download(path)
  try {
    const { data: downloadedBlob, error: downloadError } = await client.storage
      .from(bucketName)
      .download(fullPath);

    if (!downloadError && downloadedBlob) {
      return {
        blob: normalizePreviewBlob(downloadedBlob, filename),
        directUrl: publicUrl,
        usedSignedUrl: false,
      };
    }
    if (downloadError) {
      lastError = downloadError.message;
    }
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Gagal mengunduh via SDK.';
  }

  // 2. Fallback via fetch(publicUrl)
  try {
    const response = await fetch(publicUrl);
    if (response.ok) {
      const fetchedBlob = await response.blob();
      return {
        blob: normalizePreviewBlob(fetchedBlob, filename),
        directUrl: publicUrl,
        usedSignedUrl: false,
      };
    }
    lastError = `HTTP ${response.status} saat mengakses Public URL.`;
  } catch (err) {
    lastError = err instanceof Error ? err.message : lastError;
  }

  // 3. Fallback createSignedUrl(fullPath, 3600) untuk bucket private / akses terbatas
  try {
    const { data: signedData, error: signedError } = await client.storage
      .from(bucketName)
      .createSignedUrl(fullPath, 3600);

    if (!signedError && signedData?.signedUrl) {
      try {
        const signedResponse = await fetch(signedData.signedUrl);
        if (signedResponse.ok) {
          const signedBlob = await signedResponse.blob();
          return {
            blob: normalizePreviewBlob(signedBlob, filename),
            directUrl: signedData.signedUrl,
            usedSignedUrl: true,
          };
        }
      } catch {
        // Tetap kembalikan signedUrl untuk tombol Buka di Tab Baru
      }

      return {
        blob: null,
        directUrl: signedData.signedUrl,
        usedSignedUrl: true,
        errorMessage: lastError || 'File tidak dapat dimuat langsung untuk preview.',
      };
    }
    if (signedError) {
      lastError = signedError.message;
    }
  } catch (err) {
    lastError = err instanceof Error ? err.message : lastError;
  }

  return {
    blob: null,
    directUrl: publicUrl,
    usedSignedUrl: false,
    errorMessage: lastError || 'Gagal memuat file dari Supabase Storage.',
  };
}

export async function downloadStorageFile(
  bucketName: string,
  fullPath: string,
  publicUrl: string,
  filename: string,
): Promise<void> {
  const resolved = await resolveFileForPreview(bucketName, fullPath, filename);
  if (!resolved.blob) {
    const fallbackRes = await fetch(resolved.directUrl || publicUrl);
    if (!fallbackRes.ok) {
      throw new Error(resolved.errorMessage || 'Gagal mengunduh file dari Supabase Storage.');
    }
    const fallbackBlob = await fallbackRes.blob();
    const objectUrl = URL.createObjectURL(fallbackBlob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return;
  }

  const objectUrl = URL.createObjectURL(resolved.blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
