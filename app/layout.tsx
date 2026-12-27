import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Remotejowi',
  description: 'Remote jobs + CV help',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
