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
  CameraOff, 
  MapPin, 
  Heart
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

// Firebase Imports
import { useFirebase, useUser, useCollection, useMemoFirebase } from '@/firebase';
import { signInAnonymously } from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  deleteDoc, 
  collection, 
  query, 
  where, 
  limit,
  addDoc,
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

  // Auth & Permissions
  useEffect(() => {
    if (hasStarted && !user) {
      signInAnonymously(auth).catch((e) => console.error("Auth error", e));
    }

    if (hasStarted) {
      navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        .then(stream => {
          setHasCameraPermission(true);
          if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
        })
        .catch(() => setHasCameraPermission(false));
    }
  }, [hasStarted, user, auth]);

  // Online Counter Animation
  useEffect(() => {
    const interval = setInterval(() => {
      setOnlineCount(prev => prev + (Math.random() > 0.5 ? 1 : -1));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Matching Query
  const matchesQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', user.uid),
      limit(1)
    );
  }, [firestore, user]);

  const { data: matches } = useCollection(matchesQuery);

  useEffect(() => {
    if (matches && matches.length > 0) {
      setActiveMatch({ roomId: matches[0].roomId });
      setIsTransitioning(false);
    } else {
      setActiveMatch(null);
    }
  }, [matches]);

  // Heartbeat & Matchmaking
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch) return;

    const availableRef = doc(firestore, 'available_users', user.uid);
    setDoc(availableRef, {
      userId: user.uid,
      gender: 'all',
      timestamp: Date.now()
    });

    const checkInterval = setInterval(async () => {
      const othersQuery = query(
        collection(firestore, 'available_users'),
        where('userId', '!=', user.uid),
        limit(1)
      );
      const snap = await (async () => {
        try { return await (await import('firebase/firestore')).getDocs(othersQuery); } catch { return null; }
      })();

      if (snap && !snap.empty) {
        const other = snap.docs[0].data();
        const roomId = `RanTok_${[user.uid, other.userId].sort().join('_')}`;
        
        addDoc(collection(firestore, 'matches'), {
          users: [user.uid, other.userId],
          roomId,
          createdAt: serverTimestamp()
        });
        
        deleteDoc(availableRef);
        deleteDoc(doc(firestore, 'available_users', other.userId));
      }
    }, 3000);

    return () => {
      clearInterval(checkInterval);
      deleteDoc(availableRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch]);

  const handleNextUser = useCallback(async () => {
    setIsTransitioning(true);
    setActiveMatch(null);
    
    if (user && firestore) {
      await deleteDoc(doc(firestore, 'available_users', user.uid)).catch(() => {});
    }

    setTimeout(() => {
      setIsTransitioning(false);
      setCurrentUserIndex(prev => (prev + 1) % filteredUsers.length);
      if (user && firestore) {
         setDoc(doc(firestore, 'available_users', user.uid), {
          userId: user.uid,
          gender: 'all',
          timestamp: Date.now()
        });
      }
    }, 1200);
  }, [user, firestore, filteredUsers.length]);

  const handleLike = () => {
    if (!likedUsers.find(u => u.id === currentUser.id)) {
      setLikedUsers(prev => [currentUser, ...prev]);
      toast({ title: "¡Nuevo Match!", description: `Le has dado like a ${currentUser.name}.` });
    }
    handleNextUser();
  };

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-slate-950 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <Image src={PlaceHolderImages[6].imageUrl} alt="Bg" fill className="object-cover blur-2xl" priority />
        </div>
        <div className="relative z-10 space-y-10 max-w-sm w-full animate-in fade-in zoom-in duration-700">
          <div className="flex flex-col items-center gap-6">
            <div className="w-28 h-28 bg-primary/10 rounded-full flex items-center justify-center relative shadow-[0_0_50px_rgba(32,136,255,0.3)] border border-primary/20">
              <Video className="h-12 w-12 text-primary" />
            </div>
            <div>
              <h1 className="text-5xl font-black text-white tracking-tighter italic leading-none">RanTok</h1>
              <div className="flex items-center justify-center gap-2 mt-4 bg-white/5 py-1 px-4 rounded-full border border-white/10 safe-blur">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <p className="text-white/60 text-[11px] font-bold uppercase tracking-widest">{onlineCount} EN LÍNEA</p>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <Button 
              size="lg" 
              className="w-full h-20 rounded-[2.2rem] text-2xl font-black bg-primary hover:bg-primary/90 shadow-xl glow-blue"
              onClick={() => setHasStarted(true)}
            >
              CONECTAR AHORA
            </Button>
            <p className="text-white/30 text-[9px] font-medium px-10">Conectamos tu cámara con otros usuarios reales de forma segura.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="video-container bg-black touch-none">
      <div className="relative w-full h-full">
        {activeMatch ? (
          <div className="w-full h-full bg-slate-900">
            <iframe 
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=${isMuted}&interfaceConfig.TOOLBAR_BUTTONS=[]`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; autoplay"
            />
            <div className="absolute top-10 right-10 z-40">
               <div className="bg-primary px-4 py-1 rounded-full text-[10px] font-black text-white shadow-lg flex items-center gap-2">
                 <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                 USUARIO REAL CONECTADO
               </div>
            </div>
          </div>
        ) : (
          <div className={cn("relative w-full h-full transition-all duration-500", isTransitioning ? "scale-105 blur-2xl opacity-40" : "opacity-100")}>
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
            <div className="absolute top-10 left-10 w-32 h-44 rounded-[2.5rem] overflow-hidden border-2 border-white/20 shadow-2xl z-30 bg-slate-900/60 safe-blur">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
              {!hasCameraPermission && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white p-4">
                  <CameraOff className="h-6 w-6 mb-2 text-white/30" />
                  <span className="text-[9px] font-black uppercase text-center">Cámara Requerida</span>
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
                <SheetHeader><SheetTitle className="text-white">Favoritos</SheetTitle></SheetHeader>
                <div className="mt-8 space-y-4">
                  {likedUsers.length === 0 ? (
                    <p className="text-white/40 text-sm text-center py-10">No tienes likes todavía</p>
                  ) : (
                    likedUsers.map(u => (
                      <div key={u.id} className="flex items-center gap-4 bg-white/5 p-3 rounded-2xl border border-white/10">
                        <div className="relative h-10 w-10 rounded-full overflow-hidden">
                          <Image src={u.avatar} alt={u.name} fill className="object-cover" />
                        </div>
                        <p className="text-sm font-bold">{u.name}</p>
                      </div>
                    ))
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <GenderFilter currentFilter={genderFilter} onFilterChange={setGenderFilter} />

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
        onReport={() => {}}
      />

      <UserProfileOverlay isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} user={currentUser} />

      {isTransitioning && (
        <div className="absolute inset-0 z-[100] bg-black/95 safe-blur flex flex-col items-center justify-center gap-10">
          <div className="relative flex items-center justify-center">
            <div className="w-32 h-32 border border-primary/20 rounded-full animate-radar absolute" />
            <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center relative z-10">
              <Globe className="h-10 w-10 text-primary animate-spin" />
            </div>
          </div>
          <span className="text-white text-2xl font-black uppercase tracking-widest animate-pulse">Buscando usuarios...</span>
        </div>
      )}
    </div>
  );
}
