
import type {Metadata, Viewport} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: 'RanTok | Video Chat Global Aleatorio',
  description: 'Conecta al instante con personas de todo el mundo. La experiencia de video chat más rápida y segura.',
  keywords: ['video chat', 'random chat', 'rantok', 'conocer gente', 'video chat gratis'],
  authors: [{ name: 'RanTok Team' }],
  openGraph: {
    title: 'RanTok - Video Chat Global',
    description: '¿Aburrido? Conecta con alguien nuevo ahora mismo en RanTok.',
    url: 'https://rantok-app.web.app',
    siteName: 'RanTok',
    locale: 'es_ES',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RanTok | Conecta con el mundo',
    description: 'Video chat aleatorio en vivo. ¡Pruébalo ahora!',
  },
  icons: {
    icon: 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>📹</text></svg>',
  },
};

export const viewport: Viewport = {
  themeColor: '#2088FF',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;900&display=swap" rel="stylesheet" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body className="font-body antialiased bg-black overflow-hidden select-none">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
