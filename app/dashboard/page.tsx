import { redirect } from 'next/navigation';

// Página antiga (dados fictícios). A home real do aluno fica em "/".
export default function DashboardPage() {
  redirect('/');
}
