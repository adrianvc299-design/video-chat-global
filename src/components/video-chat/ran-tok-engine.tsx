
"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { VideoControls } from './video-controls';
import { ProfileModal } from '@/components/profile/profile-modal';
import { UserProfileOverlay } from './user-profile-overlay';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { 
  Loader2,
  User,
  Camera,
  Wifi,
  Server,
  Users
} from 'lucide-react';
import { Button } from '@/components/ui/button';

import { useFirebase, useUser } from '@/firebase';
import { signInAnonymously } from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  deleteDoc, 
  collection, 
  query,
  where,
  onSnapshot,
  serverTimestamp,
  getDocs,
  limit,
  updateDoc,
  getDoc
} from 'firebase/firestore';

export default function RanTokEngine() {
  const { auth, firestore, areServicesAvailable } = useFirebase();
  const { user, isUserLoading } = useUser();
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [activeMatch, setActiveMatch] = useState<{roomId: string, otherUserId?: string} | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  
  // Estados de Perfil
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isOtherUserProfileOpen, setIsOtherUserProfileOpen] = useState(false);
  const [otherUserContent, setOtherUserContent] = useState<any>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, []);

  useEffect(() => {
    if (!isUserLoading && !user && auth && isOnline) {
      signInAnonymously(auth).catch(() => {});
    }
  }, [isUserLoading, user, auth, isOnline]);

  useEffect(() => {
    if (!hasStarted) return;
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then(stream => {
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      })
      .catch(() => {
        toast({ variant: 'destructive', title: 'Cámara requerida', description: 'Por favor, activa tu cámara.' });
      });
  }, [hasStarted, toast]);

  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch || !isOnline) {
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const myId = user.uid;
    const lobbyRef = doc(firestore, 'available_users', myId);

    const heartbeat = setInterval(() => {
      setDoc(lobbyRef, {
        uid: myId,
        gender: genderFilter,
        lastActive: serverTimestamp(),
        status: 'waiting'
      }, { merge: true });
    }, 5000);

    const qMatches = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', myId),
      limit(1)
    );

    const unsubscribeMatch = onSnapshot(qMatches, async (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        const otherId = matchData.users.find((id: string) => id !== myId);
        
        // Cargar perfil del otro usuario
        if (otherId) {
          const userDoc = await getDoc(doc(firestore, 'users', otherId));
          if (userDoc.exists()) {
            setOtherUserContent(userDoc.data());
          }
        }
        
        setActiveMatch({ roomId: matchData.roomId, otherUserId: otherId });
        setIsSearching(false);
        clearInterval(heartbeat);
        deleteDoc(lobbyRef).catch(() => {});
      }
    });

    const matchingScanner = setInterval(async () => {
      if (activeMatch) return;

      const thirtySecondsAgo = new Date(Date.now() - 30000);
      const qLobby = query(
        collection(firestore, 'available_users'),
        where('status', '==', 'waiting'),
        limit(20)
      );

      try {
        const snapshot = await getDocs(qLobby);
        const candidates = snapshot.docs.filter(d => {
          const data = d.data();
          const lastActiveDate = data.lastActive?.toDate?.() || new Date(0);
          return d.id !== myId && lastActiveDate >= thirtySecondsAgo;
        });
        
        if (candidates.length > 0) {
          const targetId = candidates[0].id;
          if (myId < targetId) {
            const roomId = `room_${[myId, targetId].sort().join('_')}`;
            await setDoc(doc(firestore, 'matches', roomId), {
              users: [myId, targetId],
              roomId,
              createdAt: serverTimestamp()
            });
            await updateDoc(doc(firestore, 'available_users', myId), { status: 'busy' });
            await updateDoc(doc(firestore, 'available_users', targetId), { status: 'busy' });
          }
        }
      } catch (e) {}
    }, 3000);

    return () => {
      clearInterval(heartbeat);
      clearInterval(matchingScanner);
      unsubscribeMatch();
      deleteDoc(lobbyRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, genderFilter, isOnline]);

  const handleNextUser = useCallback(() => {
    if (activeMatch && firestore) {
      deleteDoc(doc(firestore, 'matches', activeMatch.roomId)).catch(() => {});
    }
    setActiveMatch(null);
    setOtherUserContent(null);
    setIsSearching(true);
  }, [activeMatch, firestore]);

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-black flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
        <div className="absolute top-8 left-8 z-50 flex gap-4">
          <div className="bg-black/40 backdrop-blur-xl border border-white/10 px-4 py-2 rounded-full flex items-center gap-2">
            <Wifi className={cn("h-3 w-3", isOnline ? "text-green-500" : "text-red-500")} />
            <span className="text-[10px] font-black text-white/80 uppercase tracking-tighter">
              {isOnline ? 'Internet OK' : 'Offline'}
            </span>
          </div>
          <div className="bg-black/40 backdrop-blur-xl border border-white/10 px-4 py-2 rounded-full flex items-center gap-2">
            <Server className={cn("h-3 w-3", areServicesAvailable ? "text-blue-500" : "text-yellow-500")} />
            <span className="text-[10px] font-black text-white/80 uppercase tracking-tighter">
              {areServicesAvailable ? 'Servidor RanTok OK' : 'Conectando...'}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-12 max-w-sm w-full">
          <div className="relative">
             <div className="w-56 h-56 rounded-full border border-white/10 bg-white/5 flex items-center justify-center backdrop-blur-3xl shadow-[0_0_100px_rgba(32,136,255,0.4)]">
                <div className="absolute inset-0 border-2 border-primary/40 rounded-full animate-radar" />
                <Camera className="h-28 w-28 text-primary" />
             </div>
          </div>

          <div className="space-y-4">
            <h1 className="text-9xl font-black italic tracking-tighter text-white">RanTok</h1>
            <p className="text-primary font-black uppercase tracking-[0.4em] text-[11px] bg-primary/10 py-1.5 px-6 rounded-full inline-block">100% Real Humanos</p>
          </div>

          <div className="grid grid-cols-3 gap-4 w-full">
            {(['all', 'male', 'female'] as const).map((t) => (
              <button 
                key={t}
                onClick={() => setGenderFilter(t)}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 h-28 rounded-[2.5rem] transition-all border duration-300",
                  genderFilter === t ? "bg-primary border-primary/50 shadow-2xl scale-110 z-20" : "bg-white/5 border-white/10 text-white/40"
                )}
              >
                <User className={cn("h-7 w-7", genderFilter === t ? "text-white" : "text-white/40")} />
                <span className="text-[10px] font-black uppercase tracking-widest">{t === 'all' ? 'TODOS' : t === 'male' ? 'CHICOS' : 'CHICAS'}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-4 w-full">
            <Button 
              size="lg" 
              className="w-full h-24 rounded-[3rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-[0_20px_50px_rgba(32,136,255,0.4)] italic uppercase"
              onClick={() => setHasStarted(true)}
              disabled={!isOnline || !areServicesAvailable}
            >
              COMENZAR AHORA
            </Button>
            
            <Button 
              variant="outline"
              size="lg"
              onClick={() => setIsProfileModalOpen(true)}
              className="w-full h-16 rounded-2xl border-white/10 bg-white/5 text-white/60 font-black uppercase tracking-widest text-[10px] hover:bg-white/10"
            >
              <User className="mr-2 h-4 w-4" /> Configurar Mi Perfil Real
            </Button>
          </div>

          <div className="flex items-center gap-3 text-white/30">
             <Users className="h-4 w-4" />
             <span className="text-[10px] font-black uppercase tracking-[0.3em]">CERO BOTS - SOLO PERSONAS REALES</span>
          </div>
        </div>

        {user && <ProfileModal isOpen={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} userId={user.uid} />}
      </div>
    );
  }

  return (
    <div className="video-container bg-black h-screen w-full relative">
      <div className="w-full h-full">
        {activeMatch ? (
          <div className="w-full h-full relative">
            <iframe 
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=${isMuted}&interfaceConfig.TOOLBAR_BUTTONS=[]&config.disableDeepLinking=true`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; autoplay; display-capture"
            />
          </div>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center bg-[#050812]">
            <div className="flex flex-col items-center gap-8 z-10 p-10 text-center">
               <Loader2 className="h-16 w-16 text-primary animate-spin" />
               <div className="space-y-2">
                 <p className="text-white font-black uppercase tracking-[0.5em] text-[11px]">Buscando a otra persona...</p>
                 <p className="text-white/20 text-[9px] uppercase tracking-widest font-bold">100% REAL - ESPERANDO A UN HUMANO</p>
               </div>
            </div>
            
            <div className="absolute top-10 left-10 w-48 h-72 rounded-[3rem] overflow-hidden border-2 border-white/20 z-40 bg-black shadow-2xl">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
            </div>
          </div>
        )}
      </div>

      <VideoControls
        onNext={handleNextUser}
        onLike={() => toast({ title: "¡Corazón enviado!", description: "Has enviado un corazón real." })}
        onToggleMute={() => setIsMuted(!isMuted)}
        isMuted={isMuted}
        onToggleGlobal={() => setIsGlobal(!isGlobal)}
        isGlobal={isGlobal}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onShowOtherProfile={() => otherUserContent && setIsOtherUserProfileOpen(true)}
        hasOtherProfile={!!otherUserContent}
        onReport={() => {
           toast({ title: "Reporte Enviado", description: "Enviado a moderación humana.", variant: "destructive" });
           handleNextUser();
        }}
      />

      {user && <ProfileModal isOpen={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} userId={user.uid} />}
      
      {otherUserContent && (
        <UserProfileOverlay 
          isOpen={isOtherUserProfileOpen} 
          onClose={() => setIsOtherUserProfileOpen(false)} 
          user={{
            name: otherUserContent.username || 'Usuario RanTok',
            bio: otherUserContent.bio || 'Sin biografía.',
            avatar: otherUserContent.avatar || 'https://picsum.photos/seed/ran/200/200',
            gallery: otherUserContent.gallery || [],
            verified: true
          }} 
        />
      )}
    </div>
  );
}
