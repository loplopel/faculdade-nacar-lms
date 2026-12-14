'use client';

import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

/**
 * Arquivos privados (v3.2): os links salvos no banco continuam no formato
 * ".../storage/v1/object/public/<bucket>/<arquivo>". Na hora de exibir,
 * trocamos por um link temporário assinado, que só funciona para quem
 * está logado e expira em algumas horas.
 */
const PRIVATE_BUCKETS = new Set(['course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials']);
const STORAGE_PATH = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/([^?#]+)/;
const EXPIRES_IN = 60 * 60 * 4; // 4 horas

const cache = new Map<string, { url: string; until: number }>();

export function parseStorageUrl(url: string | null | undefined) {
  if (!url) return null;
  const match = url.match(STORAGE_PATH);
  if (!match || !PRIVATE_BUCKETS.has(match[1])) return null;
  return { bucket: match[1], path: decodeURIComponent(match[2]) };
}

export async function toSignedUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  const parsed = parseStorageUrl(url);
  if (!parsed) return url; // YouTube, Vimeo, links externos: ficam como estão

  const cached = cache.get(url);
  if (cached && cached.until > Date.now()) return cached.url;

  const { data, error } = await supabase.storage.from(parsed.bucket).createSignedUrl(parsed.path, EXPIRES_IN);
  if (error || !data?.signedUrl) return url;

  cache.set(url, { url: data.signedUrl, until: Date.now() + (EXPIRES_IN - 300) * 1000 });
  return data.signedUrl;
}

/** Troca o campo `key` de cada item por um link temporário. */
export async function signItems<T>(items: T[], key: keyof T): Promise<T[]> {
  return Promise.all(
    items.map(async (item) => {
      const value = item[key] as unknown as string | null;
      return value ? { ...item, [key]: await toSignedUrl(value) } : item;
    }),
  );
}

export function useSignedUrl(url: string | null | undefined) {
  const [signed, setSigned] = useState<string | null>(() => (url && !parseStorageUrl(url) ? url : null));

  useEffect(() => {
    let active = true;
    if (!url) {
      setSigned(null);
      return;
    }
    toSignedUrl(url).then((value) => {
      if (active) setSigned(value);
    });
    return () => {
      active = false;
    };
  }, [url]);

  return signed;
}
