import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../../lib/supabaseAdmin';
import {
  AuthError,
  allowedRoles,
  canManageRole,
  isUuid,
  rateLimit,
  requireManager,
  validatePassword,
  type Role,
} from '../../../../../lib/serverAuth';

export async function POST(request: NextRequest) {
  try {
    const requester = await requireManager(request);

    if (!rateLimit(`reset-password:${requester.id}`, 20)) {
      return NextResponse.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!isUuid(userId)) {
      return NextResponse.json({ error: 'Usuário não informado.' }, { status: 400 });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const { data: target, error: targetError } = await supabaseAdmin
      .from('profiles')
      .select('id, role, store_id')
      .eq('id', userId)
      .maybeSingle();

    if (targetError) {
      console.error('[api/admin/reset-password] perfil alvo', targetError.message);
      return NextResponse.json({ error: 'Não foi possível validar o usuário.' }, { status: 500 });
    }

    if (!target) {
      return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 });
    }

    const targetRole: Role = allowedRoles.includes(target.role) ? target.role : 'funcionario';

    // Gestor não pode redefinir senha de admin/gestor (evita tomada de conta).
    const otherStore =
      requester.role === 'gestor' && (!requester.store_id || target.store_id !== requester.store_id);

    if (target.id !== requester.id && (!canManageRole(requester.role, targetRole) || otherStore)) {
      return NextResponse.json(
        { error: 'Você não pode redefinir a senha deste usuário.' },
        { status: 403 }
      );
    }

    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password });

    if (error) {
      console.error('[api/admin/reset-password] update', error.message);
      return NextResponse.json({ error: 'Não foi possível redefinir a senha.' }, { status: 400 });
    }

    return NextResponse.json({ ok: true, message: 'Senha redefinida com sucesso.' });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error('[api/admin/reset-password] erro inesperado', error);
    return NextResponse.json({ error: 'Erro inesperado ao redefinir senha.' }, { status: 500 });
  }
}
