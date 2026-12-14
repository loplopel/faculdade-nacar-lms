'use client';

import { toSignedUrl } from '../lib/storageUrl';

/**
 * Link que abre arquivos privados do Storage com um link temporário.
 * Para links externos (YouTube etc.) funciona como um <a> comum.
 */
export default function PrivateLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  async function open(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const tab = window.open('about:blank', '_blank');
    const url = (await toSignedUrl(href)) || href;
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
  }

  return (
    <a href={href} target="_blank" rel="noreferrer" onClick={open} className={className}>
      {children}
    </a>
  );
}
