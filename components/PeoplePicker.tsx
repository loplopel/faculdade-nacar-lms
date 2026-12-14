'use client';

import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';

export type PickerPerson = {
  id: string;
  full_name: string;
  email: string;
  store?: string | null;
  position?: string | null;
};

/**
 * Seleção de várias pessoas com busca, filtro por loja e "selecionar todos".
 * disabledIds: quem já está matriculado no curso escolhido (aparece marcado e travado).
 */
export default function PeoplePicker({
  people,
  selected,
  onChange,
  disabledIds = new Set<string>(),
}: {
  people: PickerPerson[];
  selected: string[];
  onChange: (ids: string[]) => void;
  disabledIds?: Set<string>;
}) {
  const [search, setSearch] = useState('');
  const [store, setStore] = useState('all');

  const stores = useMemo(
    () => Array.from(new Set(people.map((p) => p.store || 'Sem loja'))).sort((a, b) => a.localeCompare(b)),
    [people],
  );

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return people.filter((person) => {
      if (store !== 'all' && (person.store || 'Sem loja') !== store) return false;
      if (!term) return true;
      return `${person.full_name} ${person.email} ${person.position || ''}`.toLowerCase().includes(term);
    });
  }, [people, search, store]);

  const selectedSet = new Set(selected);
  const selectable = visible.filter((p) => !disabledIds.has(p.id));
  const allVisibleSelected = selectable.length > 0 && selectable.every((p) => selectedSet.has(p.id));

  function toggle(id: string) {
    onChange(selectedSet.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  function toggleAllVisible() {
    if (allVisibleSelected) {
      const remove = new Set(selectable.map((p) => p.id));
      onChange(selected.filter((id) => !remove.has(id)));
    } else {
      onChange(Array.from(new Set([...selected, ...selectable.map((p) => p.id)])));
    }
  }

  const byId = new Map(people.map((p) => [p.id, p]));

  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Buscar colaborador</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar nome, e-mail ou cargo"
            className="w-full rounded-xl border border-line bg-surface-muted py-2.5 pl-9 pr-3 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </label>
        <select
          value={store}
          onChange={(event) => setStore(event.target.value)}
          aria-label="Filtrar por loja"
          className="rounded-xl border border-line bg-surface-muted px-3 py-2.5 text-sm text-ink outline-none focus:border-brand"
        >
          <option value="all">Todas as lojas</option>
          {stores.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
        <button type="button" onClick={toggleAllVisible} disabled={selectable.length === 0} className="font-semibold text-brand hover:underline disabled:opacity-40">
          {allVisibleSelected ? 'Desmarcar todos' : `Selecionar todos (${selectable.length})`}
        </button>
        <span className="text-ink-muted">
          <strong className="text-ink">{selected.length}</strong> selecionado(s)
        </span>
      </div>

      <ul className="max-h-72 overflow-y-auto border-t border-line" role="listbox" aria-multiselectable="true" aria-label="Colaboradores">
        {visible.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-muted">Ninguém encontrado.</li>}
        {visible.map((person) => {
          const locked = disabledIds.has(person.id);
          const checked = locked || selectedSet.has(person.id);
          return (
            <li key={person.id} role="option" aria-selected={checked}>
              <button
                type="button"
                disabled={locked}
                onClick={() => toggle(person.id)}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${
                  locked ? 'cursor-not-allowed opacity-60' : checked ? 'bg-brand-soft' : 'hover:bg-surface-muted'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                    checked ? 'border-brand bg-brand text-white' : 'border-ink-faint bg-surface'
                  }`}
                  aria-hidden="true"
                >
                  {checked && <Check size={14} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{person.full_name}</span>
                  <span className="block truncate text-xs text-ink-muted">
                    {[person.store, person.position, person.email].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {locked && <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-700">Já matriculado</span>}
              </button>
            </li>
          );
        })}
      </ul>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-line p-3">
          {selected.slice(0, 12).map((id) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-1 pl-2.5 pr-1 text-xs font-semibold text-brand">
              {byId.get(id)?.full_name || 'Colaborador'}
              <button type="button" onClick={() => toggle(id)} className="rounded-full p-0.5 hover:bg-brand/10" aria-label={`Remover ${byId.get(id)?.full_name}`}>
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
          {selected.length > 12 && <span className="px-2 py-1 text-xs text-ink-muted">+ {selected.length - 12}</span>}
          <button type="button" onClick={() => onChange([])} className="ml-auto text-xs font-semibold text-ink-muted hover:text-red-700">
            Limpar
          </button>
        </div>
      )}
    </div>
  );
}
