"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { VideoControls } from './video-controls';
import { GenderFilter } from './gender-filter';
import { UserProfileOverlay } from './user-profile-overlay';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { 
  Video, 
  Globe, 
  ShieldCheck, 
  CameraOff, 
  Users, 
  User, 
  MapPin, 
  Sparkles,
  AlertCircle,
  Heart
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

interface User {
  id: string;
  name: string;
  bio: string;
  avatar: string;
  gallery: string[];
  verified: boolean;
  gender: 'male' | 'female';
  isBot: boolean;
  videoUrl?: string;
  location: string;
}

const MOCK_USERS: User[] = [
  {
    id: '1',
    name: "Alex, 24",
    bio: "Amante del café y los viajes. ¿Hablamos de música?",
    avatar: PlaceHolderImages[0].imageUrl,
    gallery: [PlaceHolderImages[4].imageUrl, PlaceHolderImages[5].imageUrl],
    verified: true,
    gender: 'male',
    isBot: true,
    location: "Barcelona, ES",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-man-working-on-his-laptop-in-a-coffee-shop-42636-large.mp4"
  },
  {
    id: '2',
    name: "Sofia, 22",
    bio: "Artista digital. ¡Hablemos de arte!",
    avatar: PlaceHolderImages[1].imageUrl,
    gallery: [PlaceHolderImages[6].imageUrl, PlaceHolderImages[2].imageUrl],
    verified: true,
    gender: 'female',
    isBot: true,
    location: "Madrid, ES",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-young-woman-talking-on-video-call-at-home-42646-large.mp4"
  },
  {
    id: '3',
    name: "Liam, 27",
    bio: "Entusiasta del fitness. La vida es demasiado corta.",
    avatar: PlaceHolderImages[2].imageUrl,
    gallery: [PlaceHolderImages[3].imageUrl, PlaceHolderImages[0].imageUrl],
    verified: true,
    gender: 'male',
    isBot: true,
    location: "London, UK",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-man-holding-a-glass-of-water-while-talking-42641-large.mp4"
  },
  {
    id: '4',
    name: "Elena, 25",
    bio: "Yoga y naturaleza. Busco conversaciones profundas.",
    avatar: PlaceHolderImages[4].imageUrl,
    gallery: [PlaceHolderImages[5].imageUrl, PlaceHolderImages[6].imageUrl],
    verified: true,
    gender: 'female',
    isBot: true,
    location: "Rome, IT",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-lighting-talking-to-camera-34534-large.mp4"
  }
];

export default function RanTokEngine() {
  const [hasStarted, setHasStarted] = useState(false);
  const [currentUserIndex, setCurrentUserIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [isGlobal, setIsGlobal] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [onlineCount, setOnlineCount] = useState(2450);
  const [likedUsers, setLikedUsers] = useState<User[]>([]);
  
  const botVideoRef = useRef<HTMLVideoElement>(null);
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const touchStart = useRef<number | null>(null);
  const safetyTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();

  const filteredUsers = useMemo(() => {
    const list = MOCK_USERS.filter(user => 
      genderFilter === 'all' || user.gender === genderFilter
    );
    return list.length > 0 ? list : MOCK_USERS;
  }, [genderFilter]);

  const currentUser = filteredUsers[currentUserIndex % filteredUsers.length];

  useEffect(() => {
    const interval = setInterval(() => {
      setOnlineCount(prev => prev + (Math.random() > 0.5 ? 1 : -1));
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (hasStarted) {
      const getCameraPermission = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
          setHasCameraPermission(true);
          if (selfVideoRef.current) {
            selfVideoRef.current.srcObject = stream;
          }
        } catch (error) {
          setHasCameraPermission(false);
          toast({
            variant: 'destructive',
            title: 'Acceso Denegado',
            description: 'Activa la cámara en los ajustes de tu navegador para continuar.',
          });
        }
      };
      getCameraPermission();
    }
  }, [hasStarted, toast]);

  const finishTransition = useCallback(() => {
    setIsTransitioning(false);
    if (safetyTimeoutRef.current) {
      clearTimeout(safetyTimeoutRef.current);
      safetyTimeoutRef.current = null;
    }
  }, []);

  const handleNextUser = useCallback(() => {
    setIsTransitioning(true);
    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    safetyTimeoutRef.current = setTimeout(() => {
      finishTransition();
    }, 1200);

    setCurrentUserIndex((prev) => (prev + 1) % filteredUsers.length);
  }, [filteredUsers.length, finishTransition]);

  const handleLike = () => {
    if (!likedUsers.find(u => u.id === currentUser.id)) {
      setLikedUsers(prev => [currentUser, ...prev]);
      toast({
        title: "¡Nuevo Match!",
        description: `Le has dado like a ${currentUser.name}. Se ha guardado en tu historial.`,
      });
    }
    handleNextUser();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!hasStarted) return;
    touchStart.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasStarted || touchStart.current === null) return;
    const touchEnd = e.changedTouches[0].clientY;
    const distance = touchStart.current - touchEnd;
    
    if (distance > 50) {
      handleNextUser();
    }
    touchStart.current = null;
  };

  const submitReport = (reason: string) => {
    setIsReportOpen(false);
    toast({
      title: "Reporte Enviado",
      description: `Se ha enviado un reporte por "${reason}". Nuestra IA lo revisará de inmediato.`,
    });
    handleNextUser();
  };

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-slate-950 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <Image
            src={PlaceHolderImages[6].imageUrl}
            alt="Background"
            fill
            className="object-cover blur-2xl scale-110"
            priority
          />
        </div>
        
        <div className="relative z-10 space-y-10 max-w-sm w-full animate-in fade-in zoom-in duration-700">
          <div className="flex flex-col items-center gap-6">
            <div className="relative">
               <div className="w-28 h-28 bg-primary/20 rounded-full flex items-center justify-center animate-radar absolute opacity-50" />
               <div className="w-28 h-28 bg-primary/10 rounded-full flex items-center justify-center relative z-10 shadow-[0_0_50px_rgba(32,136,255,0.3)] border border-primary/20">
                <Video className="h-12 w-12 text-primary" />
              </div>
              <div className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg border-2 border-slate-950 animate-pulse">
                LIVE
              </div>
            </div>
            <div>
              <h1 className="text-5xl font-black text-white tracking-tighter italic drop-shadow-2xl leading-none">RanTok</h1>
              <span className="text-primary font-black text-xl tracking-widest uppercase italic block mt-1">Video Chat</span>
              <div className="flex items-center justify-center gap-2 mt-4 bg-white/5 py-1 px-4 rounded-full border border-white/10 safe-blur">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <p className="text-white/60 text-[11px] font-bold uppercase tracking-[0.2em]">{onlineCount} EN LÍNEA</p>
              </div>
            </div>
          </div>

          <div className="space-y-8">
            <div className="bg-white/5 safe-blur rounded-[2.5rem] p-6 border border-white/10 shadow-2xl backdrop-blur-3xl">
              <p className="text-white/40 text-[10px] uppercase tracking-[0.3em] mb-5 font-black text-center">Filtro de Conexión</p>
              <div className="grid grid-cols-3 gap-4">
                <Button
                  variant="ghost"
                  className={cn(
                    "rounded-2xl h-16 flex flex-col gap-1.5 transition-all duration-300 border border-transparent",
                    genderFilter === 'all' ? "bg-primary text-white shadow-xl glow-blue border-white/10" : "text-white/40 hover:text-white hover:bg-white/10"
                  )}
                  onClick={() => setGenderFilter('all')}
                >
                  <Users className="h-6 w-6" />
                  <span className="text-[9px] font-bold uppercase">Todos</span>
                </Button>
                <Button
                  variant="ghost"
                  className={cn(
                    "rounded-2xl h-16 flex flex-col gap-1.5 transition-all duration-300 border border-transparent",
                    genderFilter === 'male' ? "bg-primary text-white shadow-xl glow-blue border-white/10" : "text-white/40 hover:text-white hover:bg-white/10"
                  )}
                  onClick={() => setGenderFilter('male')}
                >
                  <User className="h-6 w-6" />
                  <span className="text-[9px] font-bold uppercase">Chicos</span>
                </Button>
                <Button
                  variant="ghost"
                  className={cn(
                    "rounded-2xl h-16 flex flex-col gap-1.5 transition-all duration-300 border border-transparent",
                    genderFilter === 'female' ? "bg-secondary text-white shadow-xl border-white/10" : "text-white/40 hover:text-white hover:bg-white/10"
                  )}
                  onClick={() => setGenderFilter('female')}
                >
                  <User className="h-6 w-6" />
                  <span className="text-[9px] font-bold uppercase">Chicas</span>
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              <Button 
                size="lg" 
                className="w-full h-20 rounded-[2.2rem] text-2xl font-black bg-primary hover:bg-primary/90 shadow-[0_20px_40px_rgba(32,136,255,0.4)] transition-all active:scale-95 glow-blue border-t border-white/20"
                onClick={() => { setHasStarted(true); setIsMuted(false); }}
              >
                COMENZAR AHORA
              </Button>
              <p className="text-white/30 text-[9px] px-10 leading-relaxed font-medium">Al pulsar COMENZAR, confirmas que eres mayor de 18 años y aceptas nuestras normas de uso de RanTok Video Chat.</p>
            </div>
          </div>
        </div>

        <div className="absolute bottom-10 flex gap-10">
           <a href="/admin" className="text-white/20 hover:text-white/60 transition-all flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
             <ShieldCheck className="h-4 w-4" /> PANEL SUPERVISOR
           </a>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="video-container bg-black touch-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative w-full h-full">
        {isGlobal ? (
          <div className="w-full h-full bg-slate-900 animate-in fade-in duration-500">
            <iframe 
              src="https://meet.jit.si/RanTokVideoChat_GlobalRoom_Secure" 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              onLoad={finishTransition}
            />
          </div>
        ) : (
          <div className={cn("relative w-full h-full transition-all duration-500", isTransitioning ? "scale-105 blur-2xl opacity-40" : "scale-100 blur-0 opacity-100")}>
            {currentUser.videoUrl && (
              <video
                key={currentUser.videoUrl}
                ref={botVideoRef}
                src={currentUser.videoUrl}
                poster={currentUser.avatar}
                className="video-feed"
                autoPlay
                loop
                muted={isMuted}
                playsInline
                preload="auto"
                onLoadedData={finishTransition}
                onPlaying={finishTransition}
              />
            )}
            
            <div className="absolute inset-0 overlay-gradient pointer-events-none" />
            
            <div className="absolute top-10 left-10 w-32 h-44 rounded-[2.5rem] overflow-hidden border-2 border-white/20 shadow-2xl z-30 bg-slate-900/60 safe-blur group">
              <video 
                ref={selfVideoRef} 
                className="w-full h-full object-cover -scale-x-100" 
                autoPlay 
                muted 
                playsInline
              />
              {!hasCameraPermission && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white p-4">
                  <CameraOff className="h-6 w-6 mb-2 text-white/30" />
                  <span className="text-[9px] font-black uppercase tracking-tighter text-center">Cámara Desactivada</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!isGlobal && (
        <>
          <div className="absolute top-12 right-10 z-30 animate-in slide-in-from-right duration-500 flex gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" className="bg-white/10 safe-blur rounded-full px-4 h-11 border border-white/10 text-white gap-2">
                  <Heart className="h-4 w-4 text-red-500 fill-current" />
                  <span className="text-xs font-bold uppercase">{likedUsers.length}</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="bg-slate-950 border-white/10 text-white">
                <SheetHeader>
                  <SheetTitle className="text-white flex items-center gap-2">
                    <Heart className="h-5 w-5 text-red-500" /> Historial de Matches
                  </SheetTitle>
                </SheetHeader>
                <div className="mt-8 space-y-4">
                  {likedUsers.length === 0 ? (
                    <p className="text-white/40 text-center py-10">Aún no tienes matches. ¡Empieza a dar likes!</p>
                  ) : (
                    likedUsers.map(user => (
                      <div key={user.id} className="flex items-center gap-4 bg-white/5 p-3 rounded-2xl border border-white/10">
                        <div className="relative h-12 w-12 rounded-full overflow-hidden border border-white/20">
                          <Image src={user.avatar} alt={user.name} fill className="object-cover" />
                        </div>
                        <div>
                          <p className="text-sm font-bold">{user.name}</p>
                          <p className="text-[10px] text-white/60">{user.location}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </SheetContent>
            </Sheet>

            <div className="flex items-center gap-2.5 bg-white/10 safe-blur px-4 py-2 rounded-full border border-white/10 shadow-lg">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.8)]" />
              <span className="text-[10px] text-white/90 font-black uppercase tracking-[0.2em]">RanTok Live</span>
            </div>
          </div>

          <GenderFilter 
            currentFilter={genderFilter} 
            onFilterChange={(f) => {
              setGenderFilter(f);
              handleNextUser();
            }} 
          />

          <div className="absolute bottom-44 left-10 z-20 pointer-events-none animate-in slide-in-from-bottom duration-500">
            <div className="flex items-center gap-2 mb-3 bg-primary/20 safe-blur w-fit px-3 py-1 rounded-full border border-primary/20">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span className="text-[10px] text-white/90 font-black uppercase tracking-widest">{currentUser.location}</span>
            </div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-white text-4xl font-black drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)] tracking-tighter">{currentUser.name}</h2>
              {currentUser.verified && (
                <div className="bg-primary p-1 rounded-full shadow-xl">
                  <svg className="h-4 w-4 text-white fill-current" viewBox="0 0 20 20">
                    <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293l-4 4a1 1 0 01-1.414 0l-2-2a1 1 0 011.414-1.414L9 10.586l3.293-3.293a1 1 0 011.414 1.414z"/>
                  </svg>
                </div>
              )}
            </div>
            <p className="text-white/80 text-base font-medium line-clamp-2 max-w-[300px] drop-shadow-lg leading-relaxed">{currentUser.bio}</p>
          </div>
        </>
      )}

      <VideoControls
        onNext={handleNextUser}
        onLike={handleLike}
        onToggleMute={() => setIsMuted(!isMuted)}
        isMuted={isMuted}
        onToggleGlobal={() => setIsGlobal(!isGlobal)}
        isGlobal={isGlobal}
        onOpenProfile={() => setIsProfileOpen(true)}
        onReport={() => setIsReportOpen(true)}
      />

      <UserProfileOverlay
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={currentUser}
      />

      {/* Dialogo de Reporte */}
      <Dialog open={isReportOpen} onOpenChange={setIsReportOpen}>
        <DialogContent className="max-w-sm rounded-[2rem] bg-slate-900 border-white/10 p-6 text-white safe-blur">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 text-xl font-black">
              <AlertCircle className="h-6 w-6 text-red-500" /> Reportar Usuario
            </DialogTitle>
            <DialogDescription className="text-white/60 text-sm">
              Ayúdanos a mantener RanTok Video Chat seguro. ¿Cuál es el problema con {currentUser.name}?
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-4">
            {['Comportamiento inapropiado', 'Acoso', 'Contenido sexual', 'Spam / Estafa', 'Menor de edad'].map((reason) => (
              <Button
                key={reason}
                variant="outline"
                className="justify-start rounded-2xl h-12 border-white/10 hover:bg-white/5 text-white/80 hover:text-white"
                onClick={() => submitReport(reason)}
              >
                {reason}
              </Button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsReportOpen(false)} className="text-white/40 hover:text-white">Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isTransitioning && (
        <div className="absolute inset-0 z-[100] bg-black/95 safe-blur flex flex-col items-center justify-center gap-10 animate-in fade-in duration-300">
          <div className="relative flex items-center justify-center">
            <div className="w-32 h-32 border border-primary/20 rounded-full animate-radar absolute" />
            <div className="w-32 h-32 border border-primary/10 rounded-full animate-radar delay-500 absolute" />
            <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center relative z-10 shadow-[0_0_50px_rgba(32,136,255,0.4)]">
              <Globe className="h-10 w-10 text-primary animate-spin-slow" />
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <span className="text-white text-2xl font-black tracking-tighter uppercase italic">Saltando...</span>
            <div className="flex items-center gap-2 text-primary font-black text-[11px] uppercase tracking-[0.4em] animate-pulse">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Conectando en RanTok Video Chat</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
