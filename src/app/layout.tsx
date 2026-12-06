import type { Metadata } from 'next';
import { Lato } from 'next/font/google';
import './globals.css';
import PdfAutenticacaoInit from '@/components/PdfAutenticacaoInit';

const lato = Lato({
  subsets: ['latin'],
  weight: ['400', '700', '900'],
  variable: '--font-lato',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'SGC-UERN | Sistema de Gestão de Contratos e Atas',
  description: 'Sistema Integrado de Gestão e Fiscalização de Contratos e Atas da Universidade do Estado do Rio Grande do Norte (UERN / PROAD)',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={lato.variable}>
      <body className="min-h-screen bg-slate-50 text-slate-900" style={{ fontFamily: 'var(--font-lato), Lato, sans-serif' }}>
        <PdfAutenticacaoInit modulo="SGC_DOCUMENTO" />
        {children}
      </body>
    </html>
  );
}
