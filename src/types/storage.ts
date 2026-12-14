export interface BucketInfo {
  id: string;
  name: string;
  public: boolean;
  createdAt: string;
  updatedAt: string;
  fileCount: number;
  totalBytes: number;
}

export interface StorageFolder {
  kind: 'folder';
  name: string;
  fullPath: string;
}

export interface StorageFile {
  kind: 'file';
  id: string;
  name: string;
  fullPath: string;
  folderPath: string;
  size: number;
  mimeType: string;
  createdAt: string;
  updatedAt: string;
  publicUrl: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

export interface SupabaseConfigState {
  url: string;
  anonKey: string;
  source: 'env' | 'localStorage' | 'unconfigured';
}
