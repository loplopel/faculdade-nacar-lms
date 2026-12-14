import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import {
  AuthError,
  allowedRoles,
  audit,
  canActOnTarget,
  canManageRole,
  getTargetProfile,
  isUuid,
  isValidEmail,
  rateLimit,
  requireManager,
  validatePassword,
  type Role,
} from '../../../../lib/serverAuth';

type Situation = 'active' | 'inactive' | 'blocked';

const allowedSituations: Situation[] = ['active', 'inactive', 'blocked'];

function text(value: unknown, max = 200) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function nullableText(value: unknown, max = 200) {
  return text(value, max) || null;
}

export async function POST(request: NextRequest) {
  try {
    const requester = await requireManager(request);

    if (!rateLimit(`create-user:${requester.id}`, 30)) {
      return NextResponse.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429 });
    }

    const body = await request.json().catch(() => null);

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
    }

    const fullName = text(body.fullName, 120);
    const email = text(body.email, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const role: Role = allowedRoles.includes(body.role) ? body.role : 'funcionario';
    const situation: Situation = allowedSituations.includes(body.situation) ? body.situation : 'active';
    // Gestor só cria colaboradores na própria loja (v3.2).
    let storeId = nullableText(body.storeId, 36);
    if (requester.role === 'gestor') {
      if (!requester.store_id) {
        return NextResponse.json(
          { error: 'Seu perfil de gestor não tem loja cadastrada. Peça ao admin para definir sua loja.' },
          { status: 403 }
        );
      }
      storeId = requester.store_id;
    }

    if (role === 'admin' && !requester.is_master) {
      return NextResponse.json(
        { error: 'Só o administrador master pode criar administradores.' },
        { status: 403 }
      );
    }

    if (!canManageRole(requester.role, role)) {
      return NextResponse.json(
        { error: 'Gestores só podem criar funcionários e instrutores.' },
        { status: 403 }
      );
    }

    if (!fullName) {
      return NextResponse.json({ error: 'Informe o nome do usuário.' }, { status: 400 });
    }

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Informe um e-mail válido.' }, { status: 400 });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    if (storeId && !isUuid(storeId)) {
      return NextResponse.json({ error: 'Loja inválida.' }, { status: 400 });
    }

    const { data: createdUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, name: fullName },
    });

    if (createError || !createdUser.user) {
      const message = createError?.message || '';
      const duplicated = /already|registered|exists/i.test(message);
      if (!duplicated) console.error('[api/admin/users] createUser', message);

      return NextResponse.json(
        {
          error: duplicated
            ? 'Já existe um login cadastrado com este e-mail.'
            : 'Não foi possível criar o login do usuário.',
        },
        { status: duplicated ? 409 : 400 }
      );
    }

    const { error: profileError } = await supabaseAdmin.from('profiles').upsert(
      {
        id: createdUser.user.id,
        full_name: fullName,
        email,
        role,
        position: nullableText(body.position, 120),
        store_id: storeId,
        region: nullableText(body.region, 120),
        seller_name: nullableText(body.sellerName, 120),
        phone: nullableText(body.phone, 30),
        whatsapp: nullableText(body.whatsapp, 30),
        situation,
        is_active: situation === 'active',
        must_change_password: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (profileError) {
      console.error('[api/admin/users] profile upsert', profileError.message);
      // Desfaz o login para não deixar usuário "órfão" sem perfil.
      await supabaseAdmin.auth.admin.deleteUser(createdUser.user.id).catch(() => undefined);

      return NextResponse.json(
        { error: 'Não foi possível criar o perfil interno. Nenhum usuário foi criado.' },
        { status: 500 }
      );
    }

    await audit(requester, 'usuario.criado', { id: createdUser.user.id, name: fullName }, { perfil: role, email });

    return NextResponse.json({
      ok: true,
      userId: createdUser.user.id,
      message: 'Usuário criado com login e perfil interno.',
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error('[api/admin/users] erro inesperado', error);
    return NextResponse.json({ error: 'Erro inesperado ao criar usuário.' }, { status: 500 });
  }
}

/**
 * Exclui o usuário de vez (login + cadastro + histórico).
 * Só administrador. O master e o próprio usuário não podem ser excluídos.
 */
export async function DELETE(request: NextRequest) {
  try {
    const requester = await requireManager(request);

    if (requester.role !== 'admin') {
      return NextResponse.json({ error: 'Só administradores podem excluir usuários.' }, { status: 403 });
    }

    if (!rateLimit(`delete-user:${requester.id}`, 10)) {
      return NextResponse.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';

    if (!isUuid(userId)) {
      return NextResponse.json({ error: 'Usuário não informado.' }, { status: 400 });
    }

    if (userId === requester.id) {
      return NextResponse.json({ error: 'Você não pode excluir o próprio usuário.' }, { status: 403 });
    }

    const target = await getTargetProfile(userId);

    if (!target || target.is_master) {
      return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 });
    }

    if (!canActOnTarget(requester, target)) {
      return NextResponse.json({ error: 'Você não pode excluir este usuário.' }, { status: 403 });
    }

    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (error && !/not.?found/i.test(error.message)) {
      console.error('[api/admin/users] deleteUser', error.message);
      return NextResponse.json({ error: 'Não foi possível excluir o usuário.' }, { status: 400 });
    }

    // Se o login já não existia, remove o cadastro que sobrou.
    await supabaseAdmin.from('profiles').delete().eq('id', userId);

    await audit(requester, 'usuario.excluido', { id: userId, name: target.full_name || target.email }, {
      perfil: target.role,
      email: target.email,
    });

    return NextResponse.json({ ok: true, message: 'Usuário excluído.' });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error('[api/admin/users] erro inesperado ao excluir', error);
    return NextResponse.json({ error: 'Erro inesperado ao excluir usuário.' }, { status: 500 });
  }
}
