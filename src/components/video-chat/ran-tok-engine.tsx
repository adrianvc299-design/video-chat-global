
"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { VideoControls } from './video-controls';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { 
  Video, 
  MapPin, 
  Loader2,
  User,
  CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';

// Firebase
import { useFirebase, useUser, useMemoFirebase, useCollection } from '@/firebase';
import { signInAnonymously } from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  deleteDoc, 
  collection, 
  query,
  where,
  limit,
  serverTimestamp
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
  const { user } = useUser();
  const [hasStarted, setHasStarted] = useState(false);
  const [currentUserIndex, setCurrentUserIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [activeMatch, setActiveMatch] = useState<{roomId: string} | null>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  // 1. Auth anónima inmediata al pulsar comenzar
  useEffect(() => {
    if (hasStarted && !user && auth) {
      signInAnonymously(auth).catch(() => {});
    }
  }, [hasStarted, user, auth]);

  // 2. Permisos de Cámara
  useEffect(() => {
    if (!hasStarted) return;
    const enableCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setHasCameraPermission(true);
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      } catch (err) {
        toast({
          variant: 'destructive',
          title: 'Error de Cámara',
          description: 'Por favor, permite el acceso a la cámara para conectar.',
        });
      }
    };
    enableCamera();
  }, [hasStarted, toast]);

  // 3. Lógica de Matching Reactiva (Lobby)
  const lobbyQuery = useMemoFirebase(() => {
    if (!firestore || !user || !hasStarted || activeMatch) return null;
    return query(
      collection(firestore, 'available_users'),
      where('status', '==', 'waiting'),
      limit(10)
    );
  }, [firestore, user, hasStarted, activeMatch]);

  const { data: waitingUsers } = useCollection(lobbyQuery);

  const myMatchesQuery = useMemoFirebase(() => {
    if (!firestore || !user || !hasStarted) return null;
    return query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', user.uid),
      limit(1)
    );
  }, [firestore, user, hasStarted]);

  const { data: myMatches } = useCollection(myMatchesQuery);

  // Escuchar si alguien me emparejó
  useEffect(() => {
    if (myMatches && myMatches.length > 0) {
      setActiveMatch({ roomId: myMatches[0].roomId });
    }
  }, [myMatches]);

  // Intentar emparejar yo a alguien
  useEffect(() => {
    if (hasStarted && user && firestore && waitingUsers && !activeMatch) {
      const other = waitingUsers.find(u => u.id !== user.uid);
      if (other) {
        const roomId = `room_${[user.uid, other.id].sort().join('_')}`;
        // Crear el match en el servidor
        const matchRef = doc(collection(firestore, 'matches'));
        setDoc(matchRef, {
          users: [user.uid, other.id],
          roomId,
          createdAt: serverTimestamp()
        });
        // Quitarme del lobby
        deleteDoc(doc(firestore, 'available_users', user.uid));
        deleteDoc(doc(firestore, 'available_users', other.id));
        setActiveMatch({ roomId });
      } else {
        // Ponerme en el lobby
        setDoc(doc(firestore, 'available_users', user.uid), {
          status: 'waiting',
          timestamp: Date.now(),
          gender: genderFilter
        });
      }
    }
  }, [waitingUsers, user, firestore, hasStarted, activeMatch, genderFilter]);

  const filteredUsers = useMemo(() => {
    return MOCK_USERS.filter(u => genderFilter === 'all' || u.gender === genderFilter);
  }, [genderFilter]);

  const currentUser = filteredUsers[currentUserIndex % filteredUsers.length];

  const handleNextUser = useCallback(() => {
    setIsTransitioning(true);
    setActiveMatch(null);
    setTimeout(() => {
      setIsTransitioning(false);
      setCurrentUserIndex(prev => (prev + 1) % filteredUsers.length);
    }, 800);
  }, [filteredUsers.length]);

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-[#0a0c14] flex flex-col items-center justify-center p-6 text-center overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-primary/10 rounded-full blur-[120px] animate-pulse" />
        <div className="relative z-10 w-full max-w-lg flex flex-col items-center gap-10">
          <div className="relative">
            <div className="absolute inset-0 bg-primary/20 rounded-full blur-3xl" />
            <div className="relative w-44 h-44 flex items-center justify-center rounded-full border border-white/5 bg-slate-900/60 safe-blur shadow-[0_0_50px_rgba(32,136,255,0.2)]">
               <div className="absolute inset-0 border border-primary/40 rounded-full animate-radar" />
               <div className="absolute top-2 right-6 bg-red-600 text-[10px] font-black px-2 py-0.5 rounded-sm tracking-tighter animate-pulse z-20">LIVE</div>
               <Video className="h-16 w-16 text-primary relative z-10" />
            </div>
          </div>
          <h1 className="text-8xl font-black text-white italic tracking-tighter">RanTok</h1>
          <div className="w-full max-w-sm grid grid-cols-3 gap-5">
            {['all', 'male', 'female'].map((type) => (
              <button 
                key={type}
                onClick={() => setGenderFilter(type as any)}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 h-32 rounded-[2rem] transition-all border",
                  genderFilter === type ? "bg-primary border-primary/50 shadow-xl" : "bg-white/5 border-white/5"
                )}
              >
                <User className="h-7 w-7 text-white" />
                <span className="text-[10px] font-black uppercase text-white/60">{type}</span>
              </button>
            ))}
          </div>
          <Button 
            size="lg" 
            className="w-full h-24 rounded-[2.5rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-2xl uppercase italic"
            onClick={() => setHasStarted(true)}
          >
            COMENZAR AHORA
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="video-container bg-black overflow-hidden">
      <div className="relative w-full h-full">
        {activeMatch ? (
          <div className="w-full h-full bg-black">
            <iframe 
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&interfaceConfig.TOOLBAR_BUTTONS=[]&config.startWithAudioMuted=${isMuted}`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; autoplay"
            />
            <div className="absolute top-10 right-10 z-50">
               <div className="bg-green-600/90 safe-blur px-6 py-3 rounded-2xl text-[12px] font-black text-white flex items-center gap-3">
                 <CheckCircle2 className="h-5 w-5" />
                 CONEXIÓN REAL
               </div>
            </div>
          </div>
        ) : (
          <div className={cn("relative w-full h-full transition-all duration-700", isTransitioning ? "blur-3xl opacity-0" : "opacity-100")}>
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
            <div className="absolute inset-0 overlay-gradient" />
            <div className="absolute top-12 left-12 w-40 h-56 rounded-[2.5rem] overflow-hidden border-2 border-white/10 z-40 bg-slate-900/40 safe-blur">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
            </div>
          </div>
        )}
      </div>

      {!activeMatch && (
        <div className="absolute bottom-48 left-12 z-30 max-w-[85%]">
          <div className="flex items-center gap-3 mb-6 bg-primary/20 safe-blur px-5 py-2 rounded-full w-fit">
            <MapPin className="h-5 w-5 text-primary" />
            <span className="text-[12px] text-white font-black uppercase">{currentUser.location}</span>
          </div>
          <h2 className="text-white text-7xl font-black tracking-tighter italic uppercase">{currentUser.name}</h2>
          <p className="text-white/80 text-2xl font-bold max-w-xl">{currentUser.bio}</p>
        </div>
      )}

      <VideoControls
        onNext={handleNextUser}
        onLike={() => {}}
        onToggleMute={() => setIsMuted(!isMuted)}
        isMuted={isMuted}
        onToggleGlobal={() => setIsGlobal(!isGlobal)}
        isGlobal={isGlobal}
        onOpenProfile={() => {}}
        onReport={() => {}}
      />

      {(isTransitioning || !user) && (
        <div className="absolute inset-0 z-[100] bg-black/90 safe-blur flex flex-col items-center justify-center gap-10">
          <Loader2 className="h-16 w-16 text-primary animate-spin" />
          <span className="text-white text-5xl font-black uppercase italic animate-pulse">Buscando...</span>
        </div>
      )}
    </div>
  );
}
