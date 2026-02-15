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
    icon: [
      {
        url: 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>📹</text></svg>',
        type: 'image/svg+xml',
      },
    ],
  },
  other: {
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'black-translucent',
  }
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
      <body className="font-body antialiased bg-black overflow-hidden select-none">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
