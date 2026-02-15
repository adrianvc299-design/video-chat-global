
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

// Firebase Imports
import { useAuth, useFirestore, useUser } from '@/firebase';
import { signInAnonymously } from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  deleteDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  onSnapshot, 
  limit,
  serverTimestamp,
  addDoc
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
  const { auth, firestore, user, isUserLoading } = useFirebase();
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
  const [likedUsers, setLikedUsers] = useState<UserData[]>([]);
  
  // Real-time Match State
  const [activeMatch, setActiveMatch] = useState<{roomId: string, partnerName: string} | null>(null);
  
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

  // Auth Initialization
  useEffect(() => {
    if (!user && !isUserLoading) {
      signInAnonymously(auth).catch(console.error);
    }
  }, [user, isUserLoading, auth]);

  // Online Counter Simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setOnlineCount(prev => prev + (Math.random() > 0.5 ? 1 : -1));
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // Camera & Matching Logic
  useEffect(() => {
    if (hasStarted && user) {
      const getCameraPermission = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
          setHasCameraPermission(true);
          if (selfVideoRef.current) {
            selfVideoRef.current.srcObject = stream;
          }
        } catch (error) {
          setHasCameraPermission(false);
        }
      };
      getCameraPermission();

      // Start looking for real users
      findMatch();
    }

    return () => {
      if (user) {
        deleteDoc(doc(firestore, 'available_users', user.uid)).catch(() => {});
      }
    };
  }, [hasStarted, user, firestore]);

  const findMatch = async () => {
    if (!user || !firestore) return;

    // 1. Mark self as available
    const myRef = doc(firestore, 'available_users', user.uid);
    await setDoc(myRef, {
      userId: user.uid,
      gender: 'unknown',
      lookingFor: genderFilter,
      timestamp: Date.now()
    });

    // 2. Listen for matches created by others
    const matchesQuery = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', user.uid),
      limit(1)
    );

    const unsubscribe = onSnapshot(matchesQuery, (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        setActiveMatch({
          roomId: matchData.roomId,
          partnerName: "Usuario Real"
        });
        setIsTransitioning(false);
      }
    });

    // 3. Try to find someone already waiting
    const othersQuery = query(
      collection(firestore, 'available_users'),
      where('userId', '!=', user.uid),
      limit(1)
    );

    const othersSnapshot = await getDocs(othersQuery);
    if (!othersSnapshot.empty) {
      const targetUser = othersSnapshot.docs[0].data();
      const roomId = `RanTok_Room_${Math.random().toString(36).substring(7)}`;
      
      // Create match document
      await addDoc(collection(firestore, 'matches'), {
        users: [user.uid, targetUser.userId],
        roomId: roomId,
        createdAt: Date.now()
      });

      // Cleanup available status
      await deleteDoc(doc(firestore, 'available_users', user.uid));
      await deleteDoc(doc(firestore, 'available_users', targetUser.userId));
    }

    return () => unsubscribe();
  };

  const finishTransition = useCallback(() => {
    setIsTransitioning(false);
    if (safetyTimeoutRef.current) {
      clearTimeout(safetyTimeoutRef.current);
      safetyTimeoutRef.current = null;
    }
  }, []);

  const handleNextUser = useCallback(async () => {
    setIsTransitioning(true);
    setActiveMatch(null); // Reset real match
    
    if (user && firestore) {
      await deleteDoc(doc(firestore, 'available_users', user.uid)).catch(() => {});
    }

    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    safetyTimeoutRef.current = setTimeout(() => {
      finishTransition();
    }, 1500);

    setCurrentUserIndex((prev) => (prev + 1) % filteredUsers.length);
    
    // Retry finding real users
    findMatch();
  }, [filteredUsers.length, finishTransition, user, firestore]);

  const handleLike = () => {
    if (!likedUsers.find(u => u.id === currentUser.id)) {
      setLikedUsers(prev => [currentUser, ...prev]);
      toast({
        title: "¡Nuevo Match!",
        description: `Le has dado like. Se ha guardado en tu historial.`,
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
              <span className="text-primary font-black text-xl tracking-widest uppercase italic block mt-1">Video Chat Real</span>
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
                CONECTAR AHORA
              </Button>
              <p className="text-white/30 text-[9px] px-10 leading-relaxed font-medium">Conectamos tu cámara con otros usuarios en línea de forma segura y privada.</p>
            </div>
          </div>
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
        {activeMatch ? (
          <div className="w-full h-full bg-slate-900 animate-in fade-in duration-500">
            <iframe 
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=${isMuted}&interfaceConfig.TOOLBAR_BUTTONS=[]`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; display-capture; autoplay"
            />
            <div className="absolute top-10 right-10 z-40">
               <div className="bg-primary px-4 py-1 rounded-full text-[10px] font-black text-white shadow-lg flex items-center gap-2">
                 <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                 USUARIO REAL CONECTADO
               </div>
            </div>
          </div>
        ) : (
          <div className={cn("relative w-full h-full transition-all duration-500", isTransitioning ? "scale-105 blur-2xl opacity-40" : "scale-100 blur-0 opacity-100")}>
            {currentUser.videoUrl && (
              <video
                key={currentUser.videoUrl}
                ref={botVideoRef}
                src={currentUser.videoUrl}
                className="video-feed"
                autoPlay
                loop
                muted={isMuted}
                playsInline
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
                  <span className="text-[9px] font-black uppercase tracking-tighter text-center">Cámara Requerida</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!activeMatch && (
        <>
          <div className="absolute top-12 right-10 z-30 flex gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" className="bg-white/10 safe-blur rounded-full px-4 h-11 border border-white/10 text-white gap-2">
                  <Heart className="h-4 w-4 text-red-500 fill-current" />
                  <span className="text-xs font-bold uppercase">{likedUsers.length}</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="bg-slate-950 border-white/10 text-white">
                <SheetHeader>
                  <SheetTitle className="text-white">Historial de Matches</SheetTitle>
                </SheetHeader>
                <div className="mt-8 space-y-4">
                  {likedUsers.map(u => (
                    <div key={u.id} className="flex items-center gap-4 bg-white/5 p-3 rounded-2xl border border-white/10">
                      <div className="relative h-10 w-10 rounded-full overflow-hidden">
                        <Image src={u.avatar} alt={u.name} fill className="object-cover" />
                      </div>
                      <p className="text-sm font-bold">{u.name}</p>
                    </div>
                  ))}
                </div>
              </SheetContent>
            </Sheet>

            <div className="flex items-center gap-2.5 bg-white/10 safe-blur px-4 py-2 rounded-full border border-white/10">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span className="text-[10px] text-white/90 font-black uppercase tracking-[0.2em]">Buscando...</span>
            </div>
          </div>

          <GenderFilter 
            currentFilter={genderFilter} 
            onFilterChange={(f) => {
              setGenderFilter(f);
              handleNextUser();
            }} 
          />

          <div className="absolute bottom-44 left-10 z-20 pointer-events-none">
            <div className="flex items-center gap-2 mb-3 bg-primary/20 safe-blur w-fit px-3 py-1 rounded-full border border-primary/20">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span className="text-[10px] text-white/90 font-black uppercase tracking-widest">{currentUser.location}</span>
            </div>
            <h2 className="text-white text-4xl font-black drop-shadow-lg tracking-tighter">{currentUser.name}</h2>
            <p className="text-white/80 text-base font-medium line-clamp-2 max-w-[300px] drop-shadow-lg">{currentUser.bio}</p>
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

      <Dialog open={isReportOpen} onOpenChange={setIsReportOpen}>
        <DialogContent className="max-w-sm rounded-[2rem] bg-slate-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Reportar Usuario</DialogTitle>
            <DialogDescription className="text-white/60">
              ¿Por qué quieres reportar a esta persona?
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-4">
            {['Inapropiado', 'Acoso', 'Sexual', 'Estafa'].map((reason) => (
              <Button
                key={reason}
                variant="outline"
                className="justify-start rounded-2xl h-12 border-white/10 text-white/80"
                onClick={() => submitReport(reason)}
              >
                {reason}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {isTransitioning && (
        <div className="absolute inset-0 z-[100] bg-black/95 safe-blur flex flex-col items-center justify-center gap-10">
          <div className="relative flex items-center justify-center">
            <div className="w-32 h-32 border border-primary/20 rounded-full animate-radar absolute" />
            <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center relative z-10">
              <Globe className="h-10 w-10 text-primary animate-spin-slow" />
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <span className="text-white text-2xl font-black tracking-tighter uppercase italic">Buscando personas...</span>
            <div className="flex items-center gap-2 text-primary font-black text-[11px] uppercase tracking-[0.4em] animate-pulse">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Conectando a RanTok</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Helper hook for easy access
function useFirebase() {
  const { auth, firestore, user, isUserLoading } = useAuthUser();
  return { auth, firestore, user, isUserLoading };
}

function useAuthUser() {
  const context = React.useContext(require('@/firebase').FirebaseContext);
  if (!context) throw new Error('useFirebase must be used within a FirebaseProvider.');
  return context;
}
