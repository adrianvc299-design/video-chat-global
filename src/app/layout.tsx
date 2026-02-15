
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'RanTok | Video Chat Global',
  description: 'Conecta al instante con personas de todo el mundo.',
  openGraph: {
    title: 'RanTok - Video Chat Global',
    description: 'La experiencia de video chat más rápida y segura.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#2088FF',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={inter.variable}>
      <body className="font-body antialiased bg-black overflow-hidden select-none text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
