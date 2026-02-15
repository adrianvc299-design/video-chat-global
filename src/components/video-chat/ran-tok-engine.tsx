
"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { VideoControls } from './video-controls';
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
  ShieldAlert,
  User,
  Zap,
  CheckCircle2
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
  where,
  getDoc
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
  const [onlineCount, setOnlineCount] = useState(2450);
  const [likedUsers, setLikedUsers] = useState<UserData[]>([]);
  const [activeMatch, setActiveMatch] = useState<{roomId: string} | null>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  const filteredUsers = useMemo(() => {
    return MOCK_USERS.filter(u => genderFilter === 'all' || u.gender === genderFilter);
  }, [genderFilter]);

  const currentUser = filteredUsers[currentUserIndex % filteredUsers.length];

  // Auth Initialization
  useEffect(() => {
    if (!user && !isUserLoading && auth) {
      signInAnonymously(auth).catch(console.error);
    }
  }, [user, isUserLoading, auth]);

  // Camera Handling
  useEffect(() => {
    if (!hasStarted) return;

    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then(stream => {
        setHasCameraPermission(true);
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      })
      .catch(() => {
        setHasCameraPermission(false);
        toast({
          variant: "destructive",
          title: "Acceso a cámara requerido",
          description: "Permite el acceso para poder chatear con otros usuarios."
        });
      });
  }, [hasStarted, toast]);

  // Real-time Matching Logic
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch) return;

    const myId = user.uid;
    const availabilityRef = doc(firestore, 'available_users', myId);
    
    // Register as available
    setDoc(availabilityRef, {
      userId: myId,
      gender: 'all',
      lookingFor: genderFilter,
      timestamp: Date.now()
    });

    // Listen for matches where I am included
    const matchesQuery = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', myId),
      limit(1)
    );

    const unsubscribeMatches = onSnapshot(matchesQuery, (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        setActiveMatch({ roomId: matchData.roomId });
        setIsTransitioning(false);
        // Clean up availability
        deleteDoc(availabilityRef);
      }
    });

    // Search for others in lobby to create a match
    const lobbyQuery = query(
      collection(firestore, 'available_users'),
      where('timestamp', '>', Date.now() - 10000), // active in last 10s
      limit(5)
    );

    const unsubscribeLobby = onSnapshot(lobbyQuery, (snapshot) => {
      snapshot.docs.forEach(docSnap => {
        const other = docSnap.data();
        if (other.userId !== myId && !activeMatch) {
          // Smaller UID creates the room to avoid double rooms
          if (myId < other.userId) {
            const roomId = `room_${[myId, other.userId].sort().join('_')}`;
            const matchRef = doc(firestore, 'matches', roomId);
            setDoc(matchRef, {
              users: [myId, other.userId],
              roomId,
              createdAt: serverTimestamp()
            });
            deleteDoc(availabilityRef);
          }
        }
      });
    });

    return () => {
      unsubscribeMatches();
      unsubscribeLobby();
      deleteDoc(availabilityRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, genderFilter]);

  const handleNextUser = useCallback(() => {
    setIsTransitioning(true);
    if (activeMatch && user && firestore) {
      deleteDoc(doc(firestore, 'matches', activeMatch.roomId)).catch(() => {});
    }
    setActiveMatch(null);
    setTimeout(() => {
      setIsTransitioning(false);
      setCurrentUserIndex(prev => (prev + 1) % filteredUsers.length);
    }, 1000);
  }, [user, firestore, activeMatch, filteredUsers.length]);

  const handleLike = () => {
    if (!likedUsers.find(u => u.id === currentUser.id)) {
      setLikedUsers(prev => [currentUser, ...prev]);
      toast({ title: "¡Guardado!", description: `${currentUser.name} está en tus favoritos.` });
    }
    handleNextUser();
  };

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-[#1a1f2e] flex flex-col items-center justify-center p-6 text-center overflow-hidden">
        {/* Background Radial Glows */}
        <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-blue-500/10 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-blue-600/5 rounded-full blur-[100px]" />
        
        <div className="relative z-10 w-full max-w-lg flex flex-col items-center gap-8 animate-in fade-in duration-700">
          
          {/* Central Camera Icon Container */}
          <div className="relative group">
            <div className="absolute inset-0 bg-blue-500/20 rounded-full blur-2xl animate-pulse" />
            <div className="relative w-40 h-40 flex items-center justify-center rounded-full border border-white/5 bg-slate-900/40 safe-blur shadow-2xl">
               {/* Radar Effect */}
               <div className="absolute inset-0 border border-blue-500/30 rounded-full animate-radar" />
               <div className="absolute inset-0 border border-blue-500/10 rounded-full animate-radar delay-700" />
               
               {/* LIVE Badge */}
               <div className="absolute -top-1 right-8 bg-[#ef4444] text-[10px] font-black px-2 py-0.5 rounded-sm tracking-tight z-20">LIVE</div>
               
               <Video className="h-14 w-14 text-blue-500 relative z-10" />
            </div>
          </div>

          {/* Logo and Online Counter */}
          <div className="flex flex-col items-center gap-4">
            <h1 className="text-7xl font-black text-white italic tracking-tighter">RanTok</h1>
            <div className="bg-white/5 px-4 py-1.5 rounded-full border border-white/10 safe-blur flex items-center gap-2">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full shadow-[0_0_8px_#22c55e]" />
              <span className="text-[11px] font-bold text-white/70 tracking-widest uppercase">{onlineCount} EN LÍNEA</span>
            </div>
          </div>

          {/* Connection Filter */}
          <div className="w-full max-w-sm bg-white/5 rounded-[2.5rem] border border-white/10 p-8 safe-blur shadow-xl mt-4">
            <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] mb-6">Filtro de Conexión</p>
            <div className="grid grid-cols-3 gap-4">
              <button 
                onClick={() => setGenderFilter('all')}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 h-28 rounded-3xl transition-all border",
                  genderFilter === 'all' ? "bg-blue-600 border-blue-400 shadow-[0_0_25px_rgba(37,99,235,0.4)]" : "bg-white/5 border-white/10 hover:bg-white/10"
                )}
              >
                <Users className={cn("h-6 w-6", genderFilter === 'all' ? "text-white" : "text-white/40")} />
                <span className={cn("text-[9px] font-black uppercase tracking-widest", genderFilter === 'all' ? "text-white" : "text-white/40")}>Todos</span>
              </button>
              <button 
                onClick={() => setGenderFilter('male')}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 h-28 rounded-3xl transition-all border",
                  genderFilter === 'male' ? "bg-blue-600 border-blue-400 shadow-[0_0_25px_rgba(37,99,235,0.4)]" : "bg-white/5 border-white/10 hover:bg-white/10"
                )}
              >
                <User className={cn("h-6 w-6", genderFilter === 'male' ? "text-white" : "text-white/40")} />
                <span className={cn("text-[9px] font-black uppercase tracking-widest", genderFilter === 'male' ? "text-white" : "text-white/40")}>Chicos</span>
              </button>
              <button 
                onClick={() => setGenderFilter('female')}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 h-28 rounded-3xl transition-all border",
                  genderFilter === 'female' ? "bg-blue-600 border-blue-400 shadow-[0_0_25px_rgba(37,99,235,0.4)]" : "bg-white/5 border-white/10 hover:bg-white/10"
                )}
              >
                <User className={cn("h-6 w-6", genderFilter === 'female' ? "text-white" : "text-white/40")} />
                <span className={cn("text-[9px] font-black uppercase tracking-widest", genderFilter === 'female' ? "text-white" : "text-white/40")}>Chicas</span>
              </button>
            </div>
          </div>

          {/* Start Button */}
          <div className="w-full max-w-sm space-y-6 mt-4">
            <Button 
              size="lg" 
              className="w-full h-20 rounded-[2rem] text-2xl font-black bg-blue-600 hover:bg-blue-500 shadow-[0_20px_40px_rgba(37,99,235,0.3)] transition-all active:scale-95 uppercase tracking-tighter"
              onClick={() => setHasStarted(true)}
            >
              COMENZAR AHORA
            </Button>
            <p className="text-[10px] text-white/30 font-bold max-w-[280px] mx-auto leading-relaxed uppercase tracking-wider">
              Al pulsar COMENZAR, confirmas que eres mayor de 18 años y aceptas nuestras normas de uso.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="video-container bg-black touch-none overflow-hidden">
      <div className="relative w-full h-full">
        {activeMatch ? (
          <div className="w-full h-full bg-slate-950">
            <iframe 
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=${isMuted}&interfaceConfig.TOOLBAR_BUTTONS=[]&config.disableDeepLinking=true&config.localSubject=Yo&config.remoteVideoMenu.disableKick=true&config.disableSelfView=false`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; autoplay; display-capture"
            />
            <div className="absolute top-10 right-10 z-40 animate-in fade-in slide-in-from-right-10">
               <div className="bg-blue-600/90 safe-blur px-6 py-3 rounded-2xl text-[12px] font-black text-white shadow-2xl flex items-center gap-3 border border-blue-400/30">
                 <CheckCircle2 className="h-5 w-5" />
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
            
            {/* Own Camera (Preview) */}
            <div className="absolute top-10 left-10 w-36 h-48 rounded-[2rem] overflow-hidden border-2 border-white/20 shadow-2xl z-30 bg-slate-900/50 safe-blur group">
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
                <SheetHeader><SheetTitle className="text-white text-2xl font-black italic">Favoritos</SheetTitle></SheetHeader>
                <div className="mt-10 space-y-4">
                  {likedUsers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 opacity-30">
                      <Zap className="h-16 w-16 mb-4 text-blue-500" />
                      <p className="text-sm font-bold uppercase tracking-widest">Sin conexiones guardadas</p>
                    </div>
                  ) : (
                    likedUsers.map(u => (
                      <div key={u.id} className="flex items-center gap-5 bg-white/5 p-4 rounded-3xl border border-white/10 hover:bg-white/10 transition-colors">
                        <div className="relative h-14 w-14 rounded-full overflow-hidden border-2 border-blue-500/30">
                          <Image src={u.avatar} alt={u.name} fill className="object-cover" />
                        </div>
                        <div>
                          <p className="text-lg font-black">{u.name}</p>
                          <p className="text-[10px] text-white/50 font-bold uppercase tracking-widest">{u.location}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <div className="absolute bottom-48 left-10 z-20 pointer-events-none max-w-[80%]">
            <div className="flex items-center gap-2.5 mb-4 bg-blue-500/30 safe-blur w-fit px-4 py-1.5 rounded-full border border-blue-400/30">
              <MapPin className="h-4 w-4 text-blue-400" />
              <span className="text-[11px] text-white font-black uppercase tracking-[0.2em]">{currentUser.location}</span>
            </div>
            <h2 className="text-white text-6xl font-black drop-shadow-2xl tracking-tighter mb-2 italic uppercase">{currentUser.name}</h2>
            <p className="text-white/90 text-xl font-medium line-clamp-2 drop-shadow-lg leading-snug">{currentUser.bio}</p>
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

      {(isTransitioning || (hasStarted && !user && isUserLoading)) && (
        <div className="absolute inset-0 z-[100] bg-[#0f172a]/95 safe-blur flex flex-col items-center justify-center gap-12 animate-in fade-in duration-500">
          <div className="relative flex items-center justify-center">
            <div className="w-56 h-56 border-2 border-blue-500/10 rounded-full animate-radar absolute" />
            <div className="w-40 h-40 border border-blue-500/20 rounded-full animate-radar absolute delay-700" />
            <div className="w-28 h-28 bg-blue-600/20 rounded-full flex items-center justify-center relative z-10 shadow-[0_0_60px_rgba(37,99,235,0.3)]">
              <Loader2 className="h-14 w-14 text-blue-500 animate-spin" />
            </div>
          </div>
          <div className="text-center space-y-4">
            <span className="text-white text-4xl font-black uppercase tracking-[0.3em] italic animate-pulse">Buscando...</span>
            <p className="text-blue-400 text-[10px] font-black tracking-[0.5em] uppercase">Conectando con la red global</p>
          </div>
        </div>
      )}
    </div>
  );
}
