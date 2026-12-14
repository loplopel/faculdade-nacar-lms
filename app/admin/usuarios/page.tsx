'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { getCurrentUserId } from '../../../lib/auth';
import { friendlyError } from '../../../lib/errors';

type Role = 'admin' | 'gestor' | 'instrutor' | 'funcionario';
type Situation = 'active' | 'inactive' | 'blocked';

type StoreInfo = {
  id: string;
  name: string;
  code: string | null;
};

type ProfileStore = {
  name: string;
  code: string | null;
};

type Profile = {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  position: string | null;
  store_id: string | null;
  region: string | null;
  seller_name: string | null;
  phone: string | null;
  whatsapp: string | null;
  situation: Situation | null;
  is_active: boolean | null;
  created_at: string | null;
  last_seen_at?: string | null;
  must_change_password?: boolean | null;
  stores: ProfileStore | ProfileStore[] | null;
};

type CurrentProfile = {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean | null;
  is_master?: boolean | null;
};

const emptyForm = {
  fullName: '',
  email: '',
  password: '',
  role: 'funcionario' as Role,
  position: '',
  storeId: '',
  region: '',
  sellerName: '',
  phone: '',
  whatsapp: '',
  situation: 'active' as Situation,
  isActive: true,
};

const roleOptions: { value: Role; label: string; description: string }[] = [
  {
    value: 'admin',
    label: 'Admin',
    description: 'Acesso administrativo completo ao LMS.',
  },
  {
    value: 'gestor',
    label: 'Gestor',
    description: 'Perfil para acompanhar equipe, cursos e evolução.',
  },
  {
    value: 'instrutor',
    label: 'Instrutor',
    description: 'Perfil para apoiar criação de conteúdos e treinamentos.',
  },
  {
    value: 'funcionario',
    label: 'Funcionário',
    description: 'Perfil padrão para realizar cursos, provas e certificados.',
  },
];

const situationOptions: { value: Situation; label: string }[] = [
  { value: 'active', label: 'Ativo' },
  { value: 'inactive', label: 'Inativo' },
  { value: 'blocked', label: 'Bloqueado' },
];

function getStore(profile: Profile) {
  if (Array.isArray(profile.stores)) {
    return profile.stores[0];
  }

  return profile.stores;
}

function formatDate(value: string | null) {
  if (!value) return 'Não informado';

  return new Date(value).toLocaleDateString('pt-BR');
}

function roleLabel(role: string) {
  return roleOptions.find((option) => option.value === role)?.label || role;
}

function situationLabel(situation: string | null, isActive: boolean | null) {
  if (situation) {
    return situationOptions.find((option) => option.value === situation)?.label || situation;
  }

  return isActive ? 'Ativo' : 'Inativo';
}

function getPasswordError(password: string) {
  if (password.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'A senha precisa ter letras e números.';
  return null;
}

function isAdminOrManager(profile: CurrentProfile | null) {
  return profile?.role === 'admin' || profile?.role === 'gestor';
}

export default function AdminUsersPage() {
  const [currentProfile, setCurrentProfile] = useState<CurrentProfile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [stores, setStores] = useState<StoreInfo[]>([]);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);

  const [fullName, setFullName] = useState(emptyForm.fullName);
  const [email, setEmail] = useState(emptyForm.email);
  const [password, setPassword] = useState(emptyForm.password);
  const [role, setRole] = useState<Role>(emptyForm.role);
  const [position, setPosition] = useState(emptyForm.position);
  const [storeId, setStoreId] = useState(emptyForm.storeId);
  const [region, setRegion] = useState(emptyForm.region);
  const [sellerName, setSellerName] = useState(emptyForm.sellerName);
  const [phone, setPhone] = useState(emptyForm.phone);
  const [whatsapp, setWhatsapp] = useState(emptyForm.whatsapp);
  const [situation, setSituation] = useState<Situation>(emptyForm.situation);
  const [isActive, setIsActive] = useState(emptyForm.isActive);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [situationFilter, setSituationFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const filteredProfiles = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return profiles.filter((profile) => {
      const store = getStore(profile);
      const matchesSearch =
        !normalizedSearch ||
        profile.full_name.toLowerCase().includes(normalizedSearch) ||
        profile.email.toLowerCase().includes(normalizedSearch) ||
        (profile.position || '').toLowerCase().includes(normalizedSearch) ||
        (profile.region || '').toLowerCase().includes(normalizedSearch) ||
        (store?.name || '').toLowerCase().includes(normalizedSearch);

      const matchesRole = roleFilter === 'all' || profile.role === roleFilter;
      const profileSituation = profile.situation || (profile.is_active ? 'active' : 'inactive');
      const matchesSituation = situationFilter === 'all' || profileSituation === situationFilter;

      return matchesSearch && matchesRole && matchesSituation;
    });
  }, [profiles, roleFilter, search, situationFilter]);

  async function loadData() {
    setLoading(true);
    setErrorMessage('');

    const userId = await getCurrentUserId();

    if (!userId) {
      window.location.href = '/login';
      return;
    }

    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (profileError || !profileData) {
      setErrorMessage('Não foi possível carregar seu perfil. Saia e entre novamente.');
      setLoading(false);
      return;
    }

    const normalizedCurrentProfile = profileData as CurrentProfile;
    setCurrentProfile(normalizedCurrentProfile);

    if (!isAdminOrManager(normalizedCurrentProfile)) {
      setErrorMessage('Você não tem permissão para acessar o cadastro de usuários.');
      setLoading(false);
      return;
    }

    const { data: storesData, error: storesError } = await supabase
      .from('stores')
      .select('id, name, code')
      .order('name', { ascending: true });

    if (storesError) {
      setErrorMessage(`Erro ao buscar lojas: ${friendlyError(storesError.message)}`);
      setLoading(false);
      return;
    }

    const { data: profilesData, error: profilesError } = await supabase
      .from('profiles')
      .select(
        `
        id,
        full_name,
        email,
        role,
        position,
        store_id,
        region,
        seller_name,
        phone,
        whatsapp,
        situation,
        is_active,
        created_at,
        last_seen_at,
        must_change_password,
        stores (
          name,
          code
        )
      `
      )
      .order('full_name', { ascending: true });

    if (profilesError) {
      setErrorMessage(`Erro ao buscar usuários: ${friendlyError(profilesError.message)}.`);
      setLoading(false);
      return;
    }

    setStores((storesData || []) as StoreInfo[]);
    setProfiles((profilesData || []) as Profile[]);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setEditingProfileId(null);
    setFullName('');
    setEmail('');
    setPassword('');
    setRole('funcionario');
    setPosition('');
    setStoreId('');
    setRegion('');
    setSellerName('');
    setPhone('');
    setWhatsapp('');
    setSituation('active');
    setIsActive(true);
  }

  function handleEditProfile(profile: Profile) {
    setSuccessMessage('');
    setErrorMessage('');
    setEditingProfileId(profile.id);
    setFullName(profile.full_name || '');
    setEmail(profile.email || '');
    setPassword('');
    setRole(profile.role || 'funcionario');
    setPosition(profile.position || '');
    setStoreId(profile.store_id || '');
    setRegion(profile.region || '');
    setSellerName(profile.seller_name || '');
    setPhone(profile.phone || '');
    setWhatsapp(profile.whatsapp || '');
    setSituation(profile.situation || (profile.is_active ? 'active' : 'inactive'));
    setIsActive(Boolean(profile.is_active));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function getAccessToken() {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    return session?.access_token || '';
  }

  async function handleCreateUser() {
    const accessToken = await getAccessToken();

    const response = await fetch('/api/admin/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        fullName,
        email,
        password,
        role,
        position,
        storeId,
        region,
        sellerName,
        phone,
        whatsapp,
        situation,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Erro ao criar usuário.');
    }

    return result;
  }

  async function handleUpdateProfile() {
    if (!editingProfileId) return;

    const payload = {
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      role,
      position: position.trim() || null,
      store_id: storeId || null,
      region: region.trim() || null,
      seller_name: sellerName.trim() || null,
      phone: phone.trim() || null,
      whatsapp: whatsapp.trim() || null,
      situation,
      is_active: isActive && situation === 'active',
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('profiles').update(payload).eq('id', editingProfileId);

    if (error) {
      throw new Error(error.message);
    }
  }

  async function handleSaveProfile() {
    setSuccessMessage('');
    setErrorMessage('');

    if (!fullName.trim()) {
      setErrorMessage('Informe o nome do usuário.');
      return;
    }

    if (!email.trim()) {
      setErrorMessage('Informe o e-mail do usuário.');
      return;
    }

    if (!editingProfileId) {
      const passwordError = getPasswordError(password.trim());
      if (passwordError) {
        setErrorMessage(passwordError);
        return;
      }
    }

    setSaving(true);

    try {
      if (editingProfileId) {
        await handleUpdateProfile();
        setSuccessMessage('Usuário atualizado com sucesso.');
      } else {
        const result = await handleCreateUser();
        void result;
        setSuccessMessage('Usuário criado. Passe o e-mail e a senha inicial para a pessoa: no primeiro acesso ela cria a própria senha.');
      }

      resetForm();
      await loadData();
    } catch (error) {
      setErrorMessage(`Erro ao salvar usuário: ${error instanceof Error ? error.message : 'Erro inesperado.'}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPassword(profile: Profile) {
    const newPassword = window.prompt(
      `Digite a nova senha inicial para ${profile.full_name}. Use pelo menos 8 caracteres, com letras e números.`
    );

    if (!newPassword) return;

    const newPasswordError = getPasswordError(newPassword.trim());
    if (newPasswordError) {
      setErrorMessage(newPasswordError);
      return;
    }

    setSuccessMessage('');
    setErrorMessage('');

    try {
      const accessToken = await getAccessToken();
      const response = await fetch('/api/admin/users/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          userId: profile.id,
          password: newPassword.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao redefinir senha.');
      }

      setSuccessMessage(`Senha de ${profile.full_name} redefinida. No próximo acesso a pessoa vai criar uma senha nova.`);
    } catch (error) {
      setErrorMessage(`Erro ao redefinir senha: ${error instanceof Error ? error.message : 'Erro inesperado.'}`);
    }
  }

  async function handleToggleActive(profile: Profile) {
    setSuccessMessage('');
    setErrorMessage('');

    const nextActive = !profile.is_active;
    const nextSituation: Situation = nextActive ? 'active' : 'inactive';

    const { error } = await supabase
      .from('profiles')
      .update({
        is_active: nextActive,
        situation: nextSituation,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profile.id);

    if (error) {
      setErrorMessage(`Erro ao alterar situação: ${friendlyError(error.message)}`);
      return;
    }

    setSuccessMessage(nextActive ? 'Usuário ativado com sucesso.' : 'Usuário inativado com sucesso.');
    await loadData();
  }

  async function handleDeleteProfile(profile: Profile) {
    if (profile.id === currentProfile?.id) {
      setErrorMessage('Você não pode excluir o próprio usuário.');
      return;
    }

    const confirmed = window.confirm(
      `Excluir ${profile.full_name} de vez?\n\nO login, as matrículas, notas e certificados dessa pessoa serão apagados e não dá para desfazer.\n\nSe a pessoa só saiu da empresa, prefira "Inativar": o acesso é bloqueado e o histórico fica guardado.`
    );

    if (!confirmed) return;

    setSuccessMessage('');
    setErrorMessage('');

    try {
      const accessToken = await getAccessToken();
      const response = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ userId: profile.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Não foi possível excluir.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Não foi possível excluir.');
      return;
    }

    setSuccessMessage(`${profile.full_name} foi excluído.`);
    await loadData();
  }

  if (loading) {
    return (
      <main className="min-h-screen p-6 text-ink md:p-10">
        <div className="rounded-3xl border border-line bg-surface p-6">
          Carregando usuários...
        </div>
      </main>
    );
  }

  const canManage = isAdminOrManager(currentProfile);
  const viewerIsMaster = currentProfile?.role === 'admin' && currentProfile?.is_master === true;
  const assignableRoleOptions =
    currentProfile?.role === 'admin'
      ? roleOptions.filter((option) => option.value !== 'admin' || viewerIsMaster || role === 'admin')
      : roleOptions.filter((option) => option.value === 'funcionario' || option.value === 'instrutor');

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="mb-8 rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-brand">
                Administração de usuários
              </p>
              <h1 className="mt-4 text-4xl font-bold md:text-5xl">
                Usuários e acessos
              </h1>
              <p className="mt-4 max-w-3xl text-ink-soft">
                Crie o login, defina a senha inicial e organize os perfis internos da Faculdade Nacar por cargo, loja,
                região, perfil de acesso e situação.
              </p>
            </div>

          </div>
        </section>

        {successMessage && (
          <div className="mb-6 rounded-3xl border border-green-200 bg-green-50 p-5 text-green-800">
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-red-700">
            {errorMessage}
          </div>
        )}

        {!canManage ? (
          <section className="rounded-[2rem] border border-red-200 bg-red-50 p-8 text-red-700">
            <h2 className="text-2xl font-bold">Acesso restrito</h2>
            <p className="mt-3 text-sm leading-6">
              Esta área está disponível apenas para administradores e gestores.
            </p>
          </section>
        ) : (
          <div className="grid gap-8 xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
            <section className="rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">
                    {editingProfileId ? 'Editar usuário' : 'Novo usuário'}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">
                    {editingProfileId
                      ? 'Atualize as informações internas do colaborador. Para alterar senha, use o botão na lista.'
                      : 'Crie o login de acesso e o perfil interno do colaborador em uma única etapa.'}
                  </p>
                </div>

                {editingProfileId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-full border border-line bg-surface-muted px-4 py-2 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand"
                  >
                    Cancelar
                  </button>
                )}
              </div>

              <div className="grid gap-5">
                <div className="grid gap-5 md:grid-cols-2">
                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">Nome</span>
                    <input
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      placeholder="Nome completo"
                    />
                  </label>

                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">E-mail</span>
                    <input
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      placeholder="email@nacar.com.br"
                    />
                  </label>
                </div>

                {!editingProfileId && (
                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">Senha inicial</span>
                    <input
                      type="text"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      placeholder="Ex.: nacar123"
                    />
                    <span className="text-xs leading-5 text-ink-muted">
                      Use pelo menos 8 caracteres, com letras e números. O colaborador usará essa senha no primeiro acesso.
                    </span>
                  </label>
                )}

                <div className="grid gap-5 md:grid-cols-2">
                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">Perfil</span>
                    <select
                      value={role}
                      onChange={(event) => setRole(event.target.value as Role)}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    >
                      {assignableRoleOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">Situação</span>
                    <select
                      value={situation}
                      onChange={(event) => {
                        const value = event.target.value as Situation;
                        setSituation(value);
                        setIsActive(value === 'active');
                      }}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    >
                      {situationOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="grid gap-2">
                  <span className="text-sm font-bold text-ink-soft">Cargo</span>
                  <input
                    value={position}
                    onChange={(event) => setPosition(event.target.value)}
                    className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Ex.: Vendedor, Gerente, Administrativo, Marketing"
                  />
                </label>

                <div className="grid gap-5 md:grid-cols-2">
                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">Loja</span>
                    <select
                      value={storeId}
                      onChange={(event) => setStoreId(event.target.value)}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    >
                      <option value="">Sem loja vinculada</option>
                      {stores.map((store) => (
                        <option key={store.id} value={store.id}>
                          {store.code ? `${store.code} - ${store.name}` : store.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">Região</span>
                    <input
                      value={region}
                      onChange={(event) => setRegion(event.target.value)}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      placeholder="Ex.: São Paulo, Campinas, Vale do Paraíba"
                    />
                  </label>
                </div>

                <label className="grid gap-2">
                  <span className="text-sm font-bold text-ink-soft">Vendedor que atende</span>
                  <input
                    value={sellerName}
                    onChange={(event) => setSellerName(event.target.value)}
                    className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Nome do vendedor da distribuição vinculado"
                  />
                </label>

                <div className="grid gap-5 md:grid-cols-2">
                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">Telefone</span>
                    <input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      placeholder="(00) 0000-0000"
                    />
                  </label>

                  <label className="grid gap-2">
                    <span className="text-sm font-bold text-ink-soft">WhatsApp</span>
                    <input
                      value={whatsapp}
                      onChange={(event) => setWhatsapp(event.target.value)}
                      className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      placeholder="(00) 00000-0000"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-3 rounded-2xl border border-line bg-surface-muted p-4">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(event) => {
                      setIsActive(event.target.checked);
                      setSituation(event.target.checked ? 'active' : 'inactive');
                    }}
                    className="h-5 w-5"
                  />
                  <span className="text-sm font-bold text-ink-soft">Usuário ativo no LMS</span>
                </label>

                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={saving}
                  className="rounded-full bg-brand px-6 py-4 text-sm font-bold text-white shadow-sm hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : editingProfileId ? 'Salvar alterações' : 'Criar usuário'}
                </button>
              </div>
            </section>

            <section className="rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
              <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div>
                  <h2 className="text-2xl font-bold">Usuários cadastrados</h2>
                  <p className="mt-2 text-sm text-ink-muted">
                    {filteredProfiles.length} de {profiles.length} usuário(s) encontrado(s).
                  </p>
                </div>

                <button
                  type="button"
                  onClick={loadData}
                  className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
                >
                  Atualizar lista
                </button>
              </div>

              <div className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_180px_180px]">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="Buscar por nome, e-mail, cargo, região ou loja"
                />

                <select
                  value={roleFilter}
                  onChange={(event) => setRoleFilter(event.target.value)}
                  className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                >
                  <option value="all">Todos os perfis</option>
                  {roleOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <select
                  value={situationFilter}
                  onChange={(event) => setSituationFilter(event.target.value)}
                  className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                >
                  <option value="all">Todas situações</option>
                  {situationOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              {filteredProfiles.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-line bg-surface-muted p-6 text-ink-muted">
                  Nenhum usuário encontrado com os filtros atuais.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredProfiles.map((profile) => {
                    const store = getStore(profile);
                    const isSelf = profile.id === currentProfile?.id;
                    const locked = profile.role === 'admin' && !viewerIsMaster && !isSelf;
                    const profileSituation = profile.situation || (profile.is_active ? 'active' : 'inactive');

                    return (
                      <article
                        key={profile.id}
                        className="rounded-3xl border border-line bg-surface-muted p-5"
                      >
                        <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-xl font-bold text-ink">{profile.full_name}</h3>
                              <span className="rounded-full border border-accent/50 bg-accent-soft px-3 py-1 text-xs font-bold text-accent-ink">
                                {roleLabel(profile.role)}
                              </span>
                              <span
                                className={`rounded-full border px-3 py-1 text-xs font-bold ${
                                  profileSituation === 'active'
                                    ? 'border-green-200 bg-green-50 text-green-800'
                                    : profileSituation === 'blocked'
                                      ? 'border-red-200 bg-red-50 text-red-700'
                                      : 'border-line bg-surface-muted text-ink-soft'
                                }`}
                              >
                                {situationLabel(profile.situation, profile.is_active)}
                              </span>
                            </div>

                            <p className="mt-2 text-sm text-ink-muted">{profile.email}</p>
                            {(() => {
                              const info = [
                                ['Cargo', profile.position],
                                ['Loja', store?.name],
                                ['Região', profile.region],
                                ['Vendedor', profile.seller_name],
                                ['Telefone', profile.phone],
                                ['WhatsApp', profile.whatsapp],
                              ].filter(([, value]) => value);
                              return info.length > 0 ? (
                                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
                                  {info.map(([label, value]) => (
                                    <span key={label as string}>
                                      <strong className="text-ink">{label}:</strong> {value}
                                    </span>
                                  ))}
                                </div>
                              ) : null;
                            })()}

                            <p className="mt-3 text-xs text-ink-muted">
                              {profile.last_seen_at
                                ? `Último acesso em ${new Date(profile.last_seen_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                                : 'Ainda não acessou'}
                              {profile.must_change_password ? ' · aguardando criar a própria senha' : ''}
                              {' · '}cadastrado em {formatDate(profile.created_at)}
                            </p>
                          </div>

                          {locked ? (
                            <span className="self-start rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted">
                              Administrador · só o master altera
                            </span>
                          ) : (
                          <div className="flex flex-wrap gap-2 xl:justify-end">
                            <button
                              type="button"
                              onClick={() => handleEditProfile(profile)}
                              className="rounded-full border border-line bg-surface-muted px-4 py-2 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand"
                            >
                              Editar
                            </button>

                            <button
                              type="button"
                              onClick={() => handleResetPassword(profile)}
                              className="rounded-full border border-line bg-surface-muted px-4 py-2 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand"
                            >
                              Redefinir senha
                            </button>

                            {!isSelf && (
                            <button
                              type="button"
                              onClick={() => handleToggleActive(profile)}
                              className="rounded-full border border-line bg-surface-muted px-4 py-2 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand"
                            >
                              {profile.is_active ? 'Inativar' : 'Ativar'}
                            </button>
                            )}

                            {!isSelf && currentProfile?.role === 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteProfile(profile)}
                              className="rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                            >
                              Excluir
                            </button>
                            )}
                          </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
