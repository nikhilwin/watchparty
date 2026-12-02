import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Watch Together — Group Video, Voice & Chat',
  description:
    'Create or join a private watch party to watch authorized videos together in sync with real-time voice, video, and chat.',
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
