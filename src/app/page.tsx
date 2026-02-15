
import dynamic from 'next/dynamic';

// Desactivamos el SSR para el motor principal ya que requiere APIs del navegador (Navigator, MediaDevices)
const RanTokEngine = dynamic(() => import('@/components/video-chat/ran-tok-engine'), {
  ssr: false,
  loading: () => (
    <div className="h-screen w-full bg-black flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  ),
});

export default function Home() {
  return (
    <main className="h-screen w-full bg-background overflow-hidden">
      <RanTokEngine />
    </main>
  );
}
