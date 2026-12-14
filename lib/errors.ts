/**
 * Traduz erros técnicos do banco para mensagens que o usuário entende.
 * Mensagens que já vêm em português das travas do banco passam direto.
 */
export function friendlyError(message?: string | null) {
  const text = String(message || '').trim();
  if (!text) return 'Tente novamente.';

  if (/row-level security|permission denied|42501|not allowed|unauthori[sz]ed/i.test(text)) {
    return 'Você não tem permissão para esta ação.';
  }
  if (/duplicate key|already exists|unique constraint/i.test(text)) {
    return 'Já existe um cadastro com esses dados.';
  }
  if (/foreign key|violates.*constraint.*references|still referenced/i.test(text)) {
    return 'Este item está em uso em outro lugar (curso, matrícula ou trilha) e não pode ser removido agora.';
  }
  if (/check constraint|invalid input|violates check/i.test(text)) {
    return 'Algum campo está com valor inválido. Confira e tente de novo.';
  }
  if (/failed to fetch|network|fetch failed|timeout/i.test(text)) {
    return 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
  }
  if (/jwt|session|refresh token/i.test(text)) {
    return 'Sua sessão expirou. Saia e entre novamente.';
  }
  if (/column .* does not exist|relation .* does not exist|function .* does not exist|schema cache/i.test(text)) {
    return 'O sistema está sendo atualizado. Tente novamente em instantes.';
  }
  // Mensagens das travas do banco já estão em português e são claras.
  if (/[ãçéêíóúõâ]/i.test(text) && text.length <= 200) return text;

  return 'Não foi possível concluir. Tente novamente.';
}
