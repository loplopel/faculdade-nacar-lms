import './globals.css';
import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import AppShell from '../components/AppShell';

export const metadata: Metadata = {
  title: {
    default: 'Faculdade Nacar',
    template: '%s | Faculdade Nacar',
  },
  description: 'Portal oficial de treinamento, trilhas, provas e certificados do Grupo Nacar.',
  applicationName: 'Faculdade Nacar',
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.svg',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  themeColor: '#27408d',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
