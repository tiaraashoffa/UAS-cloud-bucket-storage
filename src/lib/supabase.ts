import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConfigState } from '../types/storage';

export const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_asGsqAvu-_K087faPolwZQ_tcF7TmZ0';

const STORAGE_URL_KEY = 'bucket_storage_supabase_url';
const STORAGE_ANON_KEY = 'bucket_storage_supabase_anon_key';

function sanitizeEnvValue(value?: string): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.includes('YOUR_PROJECT_ID') ||
    trimmed === 'MY_SUPABASE_URL' ||
    trimmed === 'MY_SUPABASE_ANON_KEY'
  ) {
    return '';
  }
  return trimmed.replace(/\/+$/, '');
}

export function normalizeSupabaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

export function validateSupabaseUrl(rawUrl: string): { valid: boolean; error?: string; normalized: string } {
  const normalized = normalizeSupabaseUrl(rawUrl);
  if (!normalized) {
    return { valid: false, error: 'URL Project Supabase wajib diisi.', normalized };
  }
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'URL harus diawali https:// atau http://.', normalized };
    }
    return { valid: true, normalized: parsed.origin };
  } catch {
    return {
      valid: false,
      error: 'Format URL tidak valid. Contoh: https://abcdefgh.supabase.co',
      normalized,
    };
  }
}

export function getSupabaseConfig(): SupabaseConfigState {
  const envUrl = sanitizeEnvValue(import.meta.env.VITE_SUPABASE_URL as string | undefined);
  const envKey = sanitizeEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);

  let savedUrl = '';
  let savedKey = '';
  try {
    savedUrl = sanitizeEnvValue(localStorage.getItem(STORAGE_URL_KEY) ?? undefined);
    savedKey = sanitizeEnvValue(localStorage.getItem(STORAGE_ANON_KEY) ?? undefined);
  } catch {
    // Ignore storage access errors in restricted environments
  }

  if (savedUrl) {
    return {
      url: savedUrl,
      anonKey: savedKey || envKey || DEFAULT_SUPABASE_ANON_KEY,
      source: 'localStorage',
    };
  }

  if (envUrl) {
    return {
      url: envUrl,
      anonKey: envKey || DEFAULT_SUPABASE_ANON_KEY,
      source: 'env',
    };
  }

  return {
    url: '',
    anonKey: savedKey || envKey || DEFAULT_SUPABASE_ANON_KEY,
    source: 'unconfigured',
  };
}

export function hasEnvSupabaseUrl(): boolean {
  return Boolean(sanitizeEnvValue(import.meta.env.VITE_SUPABASE_URL as string | undefined));
}

export function saveSupabaseConfigToStorage(url: string, anonKey: string): void {
  const cleanUrl = normalizeSupabaseUrl(url);
  const cleanKey = anonKey.trim() || DEFAULT_SUPABASE_ANON_KEY;
  localStorage.setItem(STORAGE_URL_KEY, cleanUrl);
  localStorage.setItem(STORAGE_ANON_KEY, cleanKey);
  cachedClient = null;
  cachedSignature = '';
}

export function clearLocalSupabaseConfig(): void {
  localStorage.removeItem(STORAGE_URL_KEY);
  localStorage.removeItem(STORAGE_ANON_KEY);
  cachedClient = null;
  cachedSignature = '';
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config.url) return null;

  const signature = `${config.url}::${config.anonKey}`;
  if (cachedClient && cachedSignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  cachedSignature = signature;
  return cachedClient;
}
