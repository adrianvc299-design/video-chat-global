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
  CameraOff, 
  MapPin, 
  Heart,
  Loader2,
  Users,
  ShieldAlert
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

// Firebase
import { useFirebase, useUser } from '@/firebase';
import { signInAnonymously } from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  deleteDoc, 
  collection, 
  query, 
  limit,
  serverTimestamp,
  onSnapshot,
  where
} from 'firebase/firestore';

interface UserData {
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

const MOCK_USERS: UserData[] = [
  {
    id: 'bot1',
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
    id: 'bot2',
    name: "Sofia, 22",
    bio: "Artista digital. ¡Hablemos de arte!",
    avatar: PlaceHolderImages[1].imageUrl,
    gallery: [PlaceHolderImages[6].imageUrl, PlaceHolderImages[2].imageUrl],
    verified: true,
    gender: 'female',
    isBot: true,
    location: "Madrid, ES",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-young-woman-talking-on-video-call-at-home-42646-large.mp4"
  }
];

export default function RanTokEngine() {
  const { auth, firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const [hasStarted, setHasStarted] = useState(false);
  const [currentUserIndex, setCurrentUserIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [likedUsers, setLikedUsers] = useState<UserData[]>([]);
  const [activeMatch, setActiveMatch] = useState<{roomId: string} | null>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  const filteredUsers = useMemo(() => {
    return MOCK_USERS.filter(u => genderFilter === 'all' || u.gender === genderFilter);
  }, [genderFilter]);

  const currentUser = filteredUsers[currentUserIndex % filteredUsers.length];

  // 1. Inicialización de Sesión y Cámara
  useEffect(() => {
    if (!hasStarted) return;
    
    setOnlineCount(3240 + Math.floor(Math.random() * 200));

    if (!user && !isUserLoading && auth) {
      signInAnonymously(auth).catch(e => {
        console.error("Auth fail", e);
        toast({
          variant: "destructive",
          title: "Error de Conexión",
          description: "No se pudo establecer conexión con el servidor RanTok."
        });
      });
    }

    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then(stream => {
        setHasCameraPermission(true);
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      })
      .catch(() => {
        setHasCameraPermission(false);
        toast({
          variant: "destructive",
          title: "Acceso denegado",
          description: "Activa la cámara para poder conectar con personas reales."
        });
      });
  }, [hasStarted, user, isUserLoading, auth, toast]);

  // 2. Registro de Disponibilidad y Matching Reactivo
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch) return;

    // Registro como disponible
    const availabilityRef = doc(firestore, 'available_users', user.uid);
    setDoc(availabilityRef, {
      userId: user.uid,
      gender: genderFilter,
      timestamp: Date.now()
    }, { merge: true });

    // Escuchar a otros usuarios disponibles (Lobby)
    const lobbyQuery = query(collection(firestore, 'available_users'), limit(10));
    const unsubscribeLobby = onSnapshot(lobbyQuery, (snapshot) => {
      snapshot.docs.forEach(docSnap => {
        const other = docSnap.data();
        if (other.userId !== user.uid && !activeMatch && !isTransitioning) {
          // El que tiene el ID más pequeño crea el Match (estrategia determinista)
          if (user.uid < other.userId) {
            const roomId = `room_${[user.uid, other.userId].sort().join('_')}`;
            const matchRef = doc(firestore, 'matches', roomId);
            setDoc(matchRef, {
              users: [user.uid, other.userId],
              roomId,
              createdAt: serverTimestamp()
            });
            // Limpiamos disponibilidad para evitar colisiones
            deleteDoc(doc(firestore, 'available_users', user.uid));
          }
        }
      });
    });

    return () => {
      unsubscribeLobby();
      deleteDoc(availabilityRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, isTransitioning, genderFilter]);

  // 3. Listener de Matches Activos
  useEffect(() => {
    if (!hasStarted || !user || !firestore) return;

    const matchesQuery = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', user.uid),
      limit(1)
    );

    const unsubscribe = onSnapshot(matchesQuery, (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        setActiveMatch({ roomId: matchData.roomId });
        setIsTransitioning(false);
      } else {
        setActiveMatch(null);
      }
    });

    return () => unsubscribe();
  }, [hasStarted, user, firestore]);

  const handleNextUser = useCallback(() => {
    setIsTransitioning(true);
    
    // Si estamos en un match real, lo cerramos
    if (activeMatch && user && firestore) {
      const matchRef = doc(firestore, 'matches', activeMatch.roomId);
      deleteDoc(matchRef).catch(() => {});
    }

    setTimeout(() => {
      setIsTransitioning(false);
      setCurrentUserIndex(prev => (prev + 1) % filteredUsers.length);
    }, 1200);
  }, [user, firestore, activeMatch, filteredUsers.length]);

  const handleLike = () => {
    if (!likedUsers.find(u => u.id === currentUser.id)) {
      setLikedUsers(prev => [currentUser, ...prev]);
      toast({ title: "¡Te gusta!", description: `Has guardado a ${currentUser.name} en tus favoritos.` });
    }
    handleNextUser();
  };

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-slate-950 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <Image src={PlaceHolderImages[6].imageUrl} alt="Background" fill className="object-cover blur-2xl" priority />
        </div>
        <div className="relative z-10 space-y-12 max-w-sm w-full animate-in fade-in zoom-in duration-1000">
          <div className="flex flex-col items-center gap-6">
            <div className="w-32 h-32 bg-primary/10 rounded-full flex items-center justify-center relative shadow-[0_0_60px_rgba(32,136,255,0.4)] border border-primary/30">
              <Video className="h-14 w-14 text-primary animate-pulse" />
            </div>
            <div>
              <h1 className="text-6xl font-black text-white tracking-tighter italic leading-none">RanTok</h1>
              <div className="flex items-center justify-center gap-2 mt-6 bg-white/5 py-1.5 px-5 rounded-full border border-white/10 safe-blur">
                <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_#22c55e]" />
                <p className="text-white/70 text-[12px] font-black uppercase tracking-[0.2em]">{onlineCount} EN VIVO</p>
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <Button 
              size="lg" 
              className="w-full h-24 rounded-[2.5rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-2xl transition-all active:scale-95 glow-blue"
              onClick={() => setHasStarted(true)}
            >
              CONECTAR AHORA
            </Button>
            <p className="text-white/40 text-[10px] font-bold uppercase tracking-widest px-10">Chat de video aleatorio seguro y verificado.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="video-container bg-black touch-none">
      <div className="relative w-full h-full">
        {activeMatch ? (
          <div className="w-full h-full bg-slate-950">
            <iframe 
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=${isMuted}&interfaceConfig.TOOLBAR_BUTTONS=[]&config.disableDeepLinking=true&config.localSubject=Yo&config.remoteVideoMenu.disableKick=true`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; autoplay; display-capture"
            />
            <div className="absolute top-10 right-10 z-40 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-500">
               <div className="bg-primary/90 safe-blur px-6 py-3 rounded-full text-[12px] font-black text-white shadow-2xl flex items-center gap-3 border border-white/30 glow-blue">
                 <Users className="h-4 w-4" />
                 USUARIO REAL CONECTADO
               </div>
            </div>
          </div>
        ) : (
          <div className={cn("relative w-full h-full transition-all duration-700", isTransitioning ? "scale-110 blur-3xl opacity-30" : "opacity-100")}>
            {currentUser.videoUrl && (
              <video
                key={currentUser.videoUrl}
                src={currentUser.videoUrl}
                className="video-feed"
                autoPlay
                loop
                muted={isMuted}
                playsInline
              />
            )}
            <div className="absolute inset-0 overlay-gradient pointer-events-none" />
            <div className="absolute top-10 left-10 w-36 h-48 rounded-[2.5rem] overflow-hidden border-2 border-white/30 shadow-2xl z-30 bg-slate-900/80 safe-blur">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
              {!hasCameraPermission && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white p-4">
                  <CameraOff className="h-6 w-6 mb-3 text-red-500" />
                  <span className="text-[10px] font-black uppercase text-center leading-tight">Cámara Requerida</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!activeMatch && (
        <>
          <div className="absolute top-12 right-10 z-30 flex gap-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" className="bg-white/10 safe-blur rounded-full px-5 h-12 border border-white/10 text-white gap-3 shadow-xl">
                  <Heart className="h-5 w-5 text-red-500 fill-current" />
                  <span className="text-sm font-black uppercase">{likedUsers.length}</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="bg-slate-950/95 safe-blur border-white/10 text-white w-full sm:max-w-md">
                <SheetHeader><SheetTitle className="text-white text-2xl font-black italic">Tus Matches</SheetTitle></SheetHeader>
                <div className="mt-10 space-y-5">
                  {likedUsers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 opacity-30">
                      <Heart className="h-16 w-16 mb-4" />
                      <p className="text-sm font-bold uppercase tracking-widest">Sin favoritos todavía</p>
                    </div>
                  ) : (
                    likedUsers.map(u => (
                      <div key={u.id} className="flex items-center gap-5 bg-white/5 p-4 rounded-3xl border border-white/10 hover:bg-white/10 transition-colors">
                        <div className="relative h-14 w-14 rounded-full overflow-hidden border-2 border-primary/30">
                          <Image src={u.avatar} alt={u.name} fill className="object-cover" />
                        </div>
                        <div>
                          <p className="text-lg font-black">{u.name}</p>
                          <p className="text-[10px] text-white/50 font-bold uppercase">{u.location}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <GenderFilter currentFilter={genderFilter} onFilterChange={setGenderFilter} />

          <div className="absolute bottom-48 left-10 z-20 pointer-events-none max-w-[80%]">
            <div className="flex items-center gap-2.5 mb-4 bg-primary/30 safe-blur w-fit px-4 py-1.5 rounded-full border border-primary/30">
              <MapPin className="h-4 w-4 text-primary" />
              <span className="text-[11px] text-white font-black uppercase tracking-widest">{currentUser.location}</span>
            </div>
            <h2 className="text-white text-5xl font-black drop-shadow-2xl tracking-tighter mb-2 italic">{currentUser.name}</h2>
            <p className="text-white/90 text-lg font-medium line-clamp-2 drop-shadow-lg leading-snug">{currentUser.bio}</p>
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
        onReport={() => {}}
      />

      <UserProfileOverlay isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} user={currentUser} />

      {(isTransitioning || (hasStarted && !user)) && (
        <div className="absolute inset-0 z-[100] bg-black/95 safe-blur flex flex-col items-center justify-center gap-12 animate-in fade-in duration-500">
          <div className="relative flex items-center justify-center">
            <div className="w-48 h-48 border-2 border-primary/20 rounded-full animate-radar absolute" />
            <div className="w-32 h-32 border border-primary/40 rounded-full animate-radar absolute delay-700" />
            <div className="w-24 h-24 bg-primary/20 rounded-full flex items-center justify-center relative z-10 shadow-[0_0_40px_rgba(32,136,255,0.3)]">
              <Loader2 className="h-12 w-12 text-primary animate-spin" />
            </div>
          </div>
          <div className="text-center space-y-2">
            <span className="text-white text-3xl font-black uppercase tracking-[0.2em] italic">Conectando...</span>
            <p className="text-white/40 text-[10px] font-bold tracking-widest uppercase">Buscando usuarios reales en línea</p>
          </div>
        </div>
      )}
    </div>
  );
}
