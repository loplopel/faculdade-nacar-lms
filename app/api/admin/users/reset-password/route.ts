import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../../lib/supabaseAdmin';
import {
  AuthError,
  audit,
  canActOnTarget,
  getTargetProfile,
  isUuid,
  rateLimit,
  requireManager,
  validatePassword,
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

    const target = await getTargetProfile(userId);

    if (!target || (target.is_master && target.id !== requester.id)) {
      return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 });
    }

    if (!canActOnTarget(requester, target)) {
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

    // Senha definida por outra pessoa: o usuário troca no próximo acesso.
    if (target.id !== requester.id) {
      await supabaseAdmin.from('profiles').update({ must_change_password: true }).eq('id', target.id);
    }

    await audit(requester, 'senha.redefinida', { id: target.id, name: target.full_name || target.email });

    return NextResponse.json({ ok: true, message: 'Senha redefinida com sucesso.' });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error('[api/admin/reset-password] erro inesperado', error);
    return NextResponse.json({ error: 'Erro inesperado ao redefinir senha.' }, { status: 500 });
  }
}
