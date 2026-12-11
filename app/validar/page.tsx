import type { Metadata } from 'next';
import ValidateCertificate from './ValidateCertificate';

export const metadata: Metadata = { title: 'Validar certificado' };

export default function ValidatePage() {
  return <ValidateCertificate />;
}
