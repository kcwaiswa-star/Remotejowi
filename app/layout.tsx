import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';
import WhatsAppButton from '@/components/WhatsAppButton';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/components/AuthProvider';

export const metadata: Metadata = {
  title: 'Remotejowi — Remote Jobs, Blueprints & Readiness',
  description: 'Find remote jobs, see how winners got hired, and check if your CV is ready before you apply.',
  manifest: '/manifest.json',
  openGraph: {
    title: 'Remotejowi',
    description: 'Remote jobs + winner blueprints + CV readiness.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <AuthProvider>
          <Navbar />
          <main className="min-h-[calc(100vh-64px)]">{children}</main>
          <WhatsAppButton />
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: { background: '#0f172a', color: '#e2e8f0', border: '1px solid #1e293b' },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
