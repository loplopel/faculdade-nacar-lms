import 'server-only';
import { NextRequest } from 'next/server';
import { supabaseAdmin } from './supabaseAdmin';

export type Role = 'admin' | 'gestor' | 'instrutor' | 'funcionario';

export const allowedRoles: Role[] = ['admin', 'gestor', 'instrutor', 'funcionario'];

type RequesterProfile = {
  id: string;
  role: Role;
  store_id: string | null;
  is_active: boolean | null;
  situation: string | null;
};

export class AuthError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

export function isActiveProfile(profile: { is_active: boolean | null; situation: string | null }) {
  const situation = String(profile.situation || '').toLowerCase();
  return profile.is_active !== false && !['inactive', 'inativo', 'blocked', 'bloqueado'].includes(situation);
}

function normalizeRole(role: unknown): Role {
  return allowedRoles.includes(role as Role) ? (role as Role) : 'funcionario';
}

/**
 * Valida o token do usuário (Bearer) e devolve o perfil, lido SEMPRE pelo ID.
 * Lança AuthError se a sessão for inválida, o perfil não existir ou estiver inativo.
 */
export async function requireManager(request: NextRequest): Promise<RequesterProfile> {
  const authorization = request.headers.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    throw new AuthError('Sessão não encontrada. Faça login novamente.', 401);
  }

  const {
    data: { user },
    error: userError,
  } = await supabaseAdmin.auth.getUser(token);

  if (userError || !user) {
    throw new AuthError('Sessão inválida. Faça login novamente.', 401);
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, role, store_id, is_active, situation')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    console.error('[serverAuth] erro ao ler perfil', profileError.message);
    throw new AuthError('Não foi possível validar seu perfil.', 500);
  }

  if (!profile) {
    throw new AuthError('Seu perfil não foi encontrado. Fale com um administrador.', 403);
  }

  const requester: RequesterProfile = { ...profile, role: normalizeRole(profile.role) };

  if (!isActiveProfile(requester) || !['admin', 'gestor'].includes(requester.role)) {
    throw new AuthError('Você não tem permissão para esta ação.', 403);
  }

  return requester;
}

/** Admin gerencia qualquer papel; gestor só funcionário e instrutor. */
export function canManageRole(requesterRole: Role, targetRole: Role) {
  if (requesterRole === 'admin') return true;
  if (requesterRole === 'gestor') return targetRole === 'funcionario' || targetRole === 'instrutor';
  return false;
}

/** Mínimo 8 caracteres, com pelo menos uma letra e um número. */
export function validatePassword(password: string) {
  if (password.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (password.length > 72) return 'A senha pode ter no máximo 72 caracteres.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'A senha precisa ter letras e números.';
  }
  return null;
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** Limite simples por instância (segunda camada; o principal é o Supabase Auth). */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit = 20, windowMs = 60_000) {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || entry.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  entry.count += 1;
  return entry.count <= limit;
}
