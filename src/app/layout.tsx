import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Watch Together — 1-on-1 Synchronized Video & Voice Calling',
  description:
    'A private cinema room for two people to watch authorized videos together in perfect sync with real-time video/voice calling and chat.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#07090e] text-slate-100 cinema-mesh min-h-screen antialiased selection:bg-indigo-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
