import type { Profile, UserRewards } from '@/types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Email wajib diisi.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Format email tidak valid.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Kata sandi wajib diisi.';
  }
  if (password.length < 6) {
    return 'Kata sandi minimal 6 karakter.';
  }
  return null;
}

export function validateFullName(fullName: string): string | null {
  const trimmed = fullName.trim();
  if (!trimmed) {
    return 'Nama lengkap wajib diisi.';
  }
  if (trimmed.length < 2) {
    return 'Nama lengkap minimal 2 karakter.';
  }
  return null;
}

/**
 * Maps Supabase and network errors to user-friendly Indonesian messages.
 */
export function mapAuthError(error: unknown): string {
  const rawMessage =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : typeof error === 'string'
        ? error
        : '';

  const normalized = rawMessage.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'Email atau kata sandi salah. Silakan periksa kembali.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Silakan cek kotak masuk email kamu.';
  }
  if (normalized.includes('user already registered') || normalized.includes('already been registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk dengan akun kamu.';
  }
  if (normalized.includes('password should be at least')) {
    return 'Kata sandi minimal harus 6 karakter.';
  }
  if (normalized.includes('unable to validate email')) {
    return 'Alamat email tidak valid. Pastikan format email sudah benar.';
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Silakan tunggu sebentar lalu coba lagi.';
  }
  if (
    normalized.includes('network') ||
    normalized.includes('fetch') ||
    normalized.includes('timeout')
  ) {
    return 'Koneksi internet bermasalah. Pastikan perangkat terhubung dan coba lagi.';
  }

  return rawMessage || 'Terjadi kesalahan. Silakan coba beberapa saat lagi.';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readOptionalString(record: Record<string, unknown>, key: string): string | undefined {
  const val = record[key];
  return typeof val === 'string' ? val : undefined;
}

function readNumber(record: Record<string, unknown>, keys: string[], fallback: number): number {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
  }
  return fallback;
}

export function parseProfileRow(raw: unknown, fallbackUserId: string): Profile | null {
  if (!isRecord(raw)) {
    return null;
  }

  const fullName = raw.full_name;
  const avatarUrl = raw.avatar_url;

  return {
    id: readOptionalString(raw, 'id') ?? fallbackUserId,
    full_name: typeof fullName === 'string' ? fullName : null,
    avatar_url: typeof avatarUrl === 'string' ? avatarUrl : null,
    created_at: readOptionalString(raw, 'created_at'),
    updated_at: readOptionalString(raw, 'updated_at'),
  };
}

export function parseUserRewardsRow(raw: unknown, fallbackUserId: string): UserRewards {
  if (!isRecord(raw)) {
    return {
      user_id: fallbackUserId,
      xp: 0,
      level: 1,
      current_streak: 0,
    };
  }

  return {
    id: readOptionalString(raw, 'id'),
    user_id: readOptionalString(raw, 'user_id') ?? fallbackUserId,
    xp: readNumber(raw, ['xp', 'total_xp'], 0),
    level: readNumber(raw, ['level', 'current_level'], 1),
    current_streak: readNumber(raw, ['current_streak'], 0),
    updated_at: readOptionalString(raw, 'updated_at'),
  };
}
