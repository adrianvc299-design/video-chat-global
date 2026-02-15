
'use client';

import dynamic from 'next/dynamic';

// En Next.js 15, ssr: false requiere que el componente sea 'use client'
const RanTokEngine = dynamic(() => import('@/components/video-chat/ran-tok-engine'), {
  ssr: false,
  loading: () => (
    <div className="h-screen w-full bg-black flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      <p className="text-white/40 font-black uppercase tracking-[0.3em] text-[10px]">Iniciando RanTok...</p>
    </div>
  ),
});

export default function Home() {
  return (
    <main className="h-screen w-full bg-black overflow-hidden">
      <RanTokEngine />
    </main>
  );
}
