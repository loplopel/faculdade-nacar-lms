import type { Metadata } from 'next';
import ValidateCertificate from '../ValidateCertificate';

export const metadata: Metadata = { title: 'Validar certificado' };

export default async function ValidateCodePage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return <ValidateCertificate initialCode={codigo} />;
}
