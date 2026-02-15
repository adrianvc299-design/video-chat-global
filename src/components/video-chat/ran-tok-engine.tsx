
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
  User,
  Zap,
  CheckCircle2
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

// Firebase
import { useFirebase, useUser, useMemoFirebase } from '@/firebase';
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
  getDocs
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

  // Auth
  useEffect(() => {
    if (hasStarted && !user && !isUserLoading && auth) {
      signInAnonymously(auth).catch(() => {});
    }
  }, [hasStarted, user, isUserLoading, auth]);

  // Camera
  useEffect(() => {
    if (!hasStarted) return;
    const enableCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setHasCameraPermission(true);
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      } catch (err) {
        setHasCameraPermission(false);
      }
    };
    enableCamera();
  }, [hasStarted]);

  // Matching Logic (Real Multi-device)
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch) return;

    const myId = user.uid;
    const availabilityRef = doc(firestore, 'available_users', myId);
    
    // Register self
    setDoc(availabilityRef, {
      userId: myId,
      gender: 'all',
      lookingFor: genderFilter,
      timestamp: Date.now()
    });

    // Listen for matches
    const matchesQuery = query(collection(firestore, 'matches'), where('users', 'array-contains', myId));
    const unsubscribeMatches = onSnapshot(matchesQuery, (snap) => {
      if (!snap.empty) {
        const matchData = snap.docs[0].data();
        setActiveMatch({ roomId: matchData.roomId });
        deleteDoc(availabilityRef).catch(() => {});
      }
    });

    // Proactive matching (if I'm the one with smaller ID)
    const lobbyQuery = query(collection(firestore, 'available_users'), limit(50));
    const unsubscribeLobby = onSnapshot(lobbyQuery, (snap) => {
      snap.docs.forEach(docSnap => {
        const other = docSnap.data();
        if (other.userId !== myId && myId < other.userId) {
          const roomId = `room_${[myId, other.userId].sort().join('_')}`;
          setDoc(doc(firestore, 'matches', roomId), {
            users: [myId, other.userId],
            roomId,
            createdAt: serverTimestamp()
          });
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
    if (activeMatch && firestore) {
      deleteDoc(doc(firestore, 'matches', activeMatch.roomId)).catch(() => {});
    }
    setActiveMatch(null);
    setTimeout(() => {
      setIsTransitioning(false);
      setCurrentUserIndex(prev => (prev + 1) % filteredUsers.length);
    }, 800);
  }, [firestore, activeMatch, filteredUsers.length]);

  const handleLike = () => {
    if (!likedUsers.find(u => u.id === currentUser.id)) {
      setLikedUsers(prev => [currentUser, ...prev]);
    }
    handleNextUser();
  };

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-[#0a0c14] flex flex-col items-center justify-center p-6 text-center overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-primary/10 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-secondary/10 rounded-full blur-[120px] animate-pulse delay-700" />
        
        <div className="relative z-10 w-full max-w-lg flex flex-col items-center gap-10 animate-in fade-in zoom-in duration-700">
          <div className="relative">
            <div className="absolute inset-0 bg-primary/20 rounded-full blur-3xl" />
            <div className="relative w-44 h-44 flex items-center justify-center rounded-full border border-white/5 bg-slate-900/60 safe-blur shadow-[0_0_50px_rgba(32,136,255,0.2)]">
               <div className="absolute inset-0 border border-primary/40 rounded-full animate-radar" />
               <div className="absolute inset-0 border border-primary/20 rounded-full animate-radar [animation-delay:1s]" />
               <div className="absolute top-2 right-6 bg-red-600 text-[10px] font-black px-2 py-0.5 rounded-sm tracking-tighter animate-pulse z-20">LIVE</div>
               <Video className="h-16 w-16 text-primary relative z-10" />
            </div>
          </div>

          <div className="flex flex-col items-center gap-4">
            <h1 className="text-8xl font-black text-white italic tracking-tighter drop-shadow-2xl">RanTok</h1>
            <div className="bg-white/5 px-6 py-2 rounded-full border border-white/10 safe-blur flex items-center gap-3">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_12px_#22c55e]" />
              <span className="text-[12px] font-black text-white/80 tracking-[0.2em] uppercase">{onlineCount} EN LÍNEA</span>
            </div>
          </div>

          <div className="w-full max-w-sm bg-slate-900/40 rounded-[3rem] border border-white/5 p-8 safe-blur shadow-2xl">
            <div className="grid grid-cols-3 gap-5">
              {[
                { id: 'all', icon: Users, label: 'Todos' },
                { id: 'male', icon: User, label: 'Chicos' },
                { id: 'female', icon: User, label: 'Chicas' }
              ].map((item) => (
                <button 
                  key={item.id}
                  onClick={() => setGenderFilter(item.id as any)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-3 h-32 rounded-[2rem] transition-all border duration-300",
                    genderFilter === item.id 
                      ? "bg-primary border-primary/50 shadow-[0_0_35px_rgba(32,136,255,0.4)] scale-105" 
                      : "bg-white/5 border-white/5 hover:bg-white/10"
                  )}
                >
                  <item.icon className={cn("h-7 w-7", genderFilter === item.id ? "text-white" : "text-white/30")} />
                  <span className={cn("text-[10px] font-black uppercase tracking-widest", genderFilter === item.id ? "text-white" : "text-white/30")}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="w-full max-w-sm space-y-6">
            <Button 
              size="lg" 
              className="w-full h-24 rounded-[2.5rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-[0_20px_50px_rgba(32,136,255,0.4)] transition-all active:scale-95 uppercase italic tracking-tighter"
              onClick={() => setHasStarted(true)}
            >
              COMENZAR AHORA
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="video-container bg-black touch-none overflow-hidden select-none">
      <div className="relative w-full h-full">
        {activeMatch ? (
          <div className="w-full h-full bg-black animate-in fade-in duration-1000">
            <iframe 
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=${isMuted}&interfaceConfig.TOOLBAR_BUTTONS=[]&config.disableDeepLinking=true&config.localSubject=Yo&config.remoteVideoMenu.disableKick=true`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; autoplay; display-capture"
            />
            <div className="absolute top-10 right-10 z-50">
               <div className="bg-green-600/90 safe-blur px-6 py-3 rounded-2xl text-[12px] font-black text-white shadow-2xl flex items-center gap-3 border border-green-400/30">
                 <CheckCircle2 className="h-5 w-5" />
                 USUARIO REAL CONECTADO
               </div>
            </div>
          </div>
        ) : (
          <div className={cn("relative w-full h-full transition-all duration-1000", isTransitioning ? "scale-125 blur-3xl opacity-0" : "opacity-100")}>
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
            <div className="absolute top-12 left-12 w-40 h-56 rounded-[2.5rem] overflow-hidden border-2 border-white/10 shadow-2xl z-40 bg-slate-900/40 safe-blur">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
            </div>
          </div>
        )}
      </div>

      {!activeMatch && (
        <>
          <div className="absolute bottom-48 left-12 z-30 pointer-events-none max-w-[85%] animate-in slide-in-from-left-10 duration-700">
            <div className="flex items-center gap-3 mb-6 bg-primary/20 safe-blur w-fit px-5 py-2 rounded-full border border-primary/20">
              <MapPin className="h-5 w-5 text-primary" />
              <span className="text-[12px] text-white font-black uppercase tracking-[0.3em]">{currentUser.location}</span>
            </div>
            <h2 className="text-white text-7xl font-black tracking-tighter mb-4 italic uppercase">{currentUser.name}</h2>
            <p className="text-white/80 text-2xl font-bold line-clamp-2 leading-tight max-w-xl">{currentUser.bio}</p>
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

      {(isTransitioning || (hasStarted && !user)) && (
        <div className="absolute inset-0 z-[100] bg-black/90 safe-blur flex flex-col items-center justify-center gap-14 animate-in fade-in duration-500">
          <div className="relative flex items-center justify-center">
            <div className="w-64 h-64 border-2 border-primary/10 rounded-full animate-radar absolute" />
            <div className="w-32 h-32 bg-primary/20 rounded-full flex items-center justify-center relative z-10 shadow-[0_0_80px_rgba(32,136,255,0.3)]">
              <Loader2 className="h-16 w-16 text-primary animate-spin" />
            </div>
          </div>
          <div className="text-center space-y-6">
            <span className="text-white text-5xl font-black uppercase tracking-[0.4em] italic animate-pulse">Buscando...</span>
          </div>
        </div>
      )}
    </div>
  );
}
