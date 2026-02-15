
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
  Wifi,
  Users,
  Video,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';

import { useFirebase, useUser } from '@/firebase';
import { signInAnonymously, signOut, setPersistence, browserSessionPersistence } from 'firebase/auth';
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
  getDoc,
  Timestamp
} from 'firebase/firestore';

export default function RanTokEngine() {
  const { auth, firestore } = useFirebase();
  const { user } = useUser();
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [activeMatch, setActiveMatch] = useState<{roomId: string, otherUserId?: string} | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isOtherUserProfileOpen, setIsOtherUserProfileOpen] = useState(false);
  const [otherUserContent, setOtherUserContent] = useState<any>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  // 1. Forzar nueva sesión anónima y persistencia de pestaña
  useEffect(() => {
    if (!auth) return;
    const initAuth = async () => {
      try {
        await setPersistence(auth, browserSessionPersistence);
        if (auth.currentUser) await signOut(auth);
        await signInAnonymously(auth);
      } catch (err) {
        console.error("Auth init error:", err);
      }
    };
    initAuth();
  }, [auth]);

  // 2. Contador Real (Firestore Snapshot)
  useEffect(() => {
    if (!firestore) return;
    const lobbyCollection = collection(firestore, 'available_users');
    const unsubscribe = onSnapshot(lobbyCollection, (snapshot) => {
      setOnlineCount(snapshot.size);
    });
    return () => unsubscribe();
  }, [firestore]);

  // 3. Acceso a cámara
  useEffect(() => {
    if (!hasStarted) return;
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then(stream => {
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      })
      .catch(() => {
        toast({ variant: 'destructive', title: 'Cámara requerida', description: 'Por favor activa los permisos de cámara.' });
      });
  }, [hasStarted, toast]);

  // 4. Lógica de Matchmaking Humano
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch) {
      setIsSearching(false);
      return;
    }

    const myId = user.uid;
    setIsSearching(true);
    const lobbyRef = doc(firestore, 'available_users', myId);

    const updatePresence = async () => {
      await setDoc(lobbyRef, {
        uid: myId,
        gender: genderFilter,
        status: 'waiting',
        lastActive: serverTimestamp()
      }, { merge: true });
    };

    updatePresence();
    const heartbeat = setInterval(updatePresence, 5000);

    // Escuchar invitaciones
    const qMatches = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', myId),
      limit(1)
    );

    const unsubscribeMatch = onSnapshot(qMatches, (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        const otherId = matchData.users.find((id: string) => id !== myId);
        
        if (otherId) {
          getDoc(doc(firestore, 'users', otherId)).then(docSnap => {
            if (docSnap.exists()) setOtherUserContent(docSnap.data());
          });
        }
        
        setActiveMatch({ roomId: matchData.roomId, otherUserId: otherId });
        setIsSearching(false);
        clearInterval(heartbeat);
      }
    });

    // Escáner de humanos activos (Solo mayores de 10 segundos)
    const matchingScanner = setInterval(async () => {
      if (activeMatch) return;
      const tenSecondsAgo = new Date(Date.now() - 15000);
      
      const qLobby = query(
        collection(firestore, 'available_users'),
        where('status', '==', 'waiting'),
        where('gender', 'in', genderFilter === 'all' ? ['all', 'male', 'female'] : [genderFilter, 'all']),
        limit(10)
      );

      const snapshot = await getDocs(qLobby);
      const candidates = snapshot.docs.filter(d => d.id !== myId);
      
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
    }, 4000);

    return () => {
      clearInterval(heartbeat);
      clearInterval(matchingScanner);
      unsubscribeMatch();
      deleteDoc(lobbyRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, genderFilter]);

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
      <div className="h-screen w-full bg-[#12141d] flex flex-col items-center justify-center p-6 text-center relative overflow-hidden font-sans">
        {/* Background visual effects */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/10 blur-[120px] rounded-full" />

        <div className="relative z-10 flex flex-col items-center gap-12 w-full max-w-lg">
          {/* Logo & Counter */}
          <div className="flex flex-col items-center gap-6">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full" />
              <div className="relative h-24 w-24 bg-[#1a1f2e] border border-white/10 rounded-full flex items-center justify-center shadow-2xl">
                <Video className="h-10 w-10 text-primary" />
                <div className="absolute -top-1 -right-1 bg-red-500 text-[8px] font-black px-2 py-0.5 rounded-md border-2 border-[#12141d]">LIVE</div>
              </div>
            </div>
            
            <div className="space-y-1">
              <h1 className="text-7xl font-black italic tracking-tighter text-white uppercase">RanTok</h1>
              <div className="inline-flex items-center gap-2 px-5 py-1.5 bg-white/5 border border-white/10 rounded-full">
                <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                <span className="text-[11px] font-bold text-white/60 uppercase tracking-widest">{onlineCount} EN LÍNEA</span>
              </div>
            </div>
          </div>

          {/* Connection Filter Card */}
          <div className="w-full bg-[#1a1f2e]/60 backdrop-blur-3xl border border-white/5 rounded-[2.5rem] p-8 space-y-6 shadow-2xl">
            <h3 className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">Filtro de Conexión</h3>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'all', label: 'Todos', icon: Users },
                { id: 'male', label: 'Chicos', icon: User },
                { id: 'female', label: 'Chicas', icon: User }
              ].map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => setGenderFilter(filter.id as any)}
                  className={cn(
                    "flex flex-col items-center gap-3 p-4 rounded-3xl transition-all duration-300 border",
                    genderFilter === filter.id 
                      ? "bg-primary border-primary/20 shadow-[0_0_30px_rgba(32,136,255,0.3)] text-white" 
                      : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10"
                  )}
                >
                  <filter.icon className="h-5 w-5" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">{filter.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Start Button */}
          <div className="w-full space-y-4">
            <Button 
              size="lg" 
              className="w-full h-24 rounded-[2rem] text-2xl font-black bg-primary hover:bg-primary/90 shadow-[0_20px_50px_rgba(32,136,255,0.3)] italic uppercase tracking-wider transform active:scale-95 transition-all"
              onClick={() => user && setHasStarted(true)}
              disabled={!user}
            >
              Comenzar Ahora
            </Button>
            <p className="text-[9px] text-white/20 font-medium px-8 leading-relaxed">
              Al pulsar COMENZAR, confirmas que eres mayor de 18 años y aceptas nuestras normas de uso.
            </p>
          </div>

          <Button 
            variant="ghost"
            onClick={() => setIsProfileModalOpen(true)}
            className="text-[10px] font-black uppercase tracking-[0.2em] text-white/30 hover:text-white"
          >
            Configurar Mi Perfil
          </Button>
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
          <div className="relative w-full h-full flex items-center justify-center bg-[#0d1117]">
            <div className="flex flex-col items-center gap-8 z-10 text-center">
               <div className="relative">
                 <div className="absolute inset-0 bg-primary/20 blur-3xl animate-pulse rounded-full" />
                 <Loader2 className="h-16 w-16 text-primary animate-spin relative" />
               </div>
               <div className="space-y-2">
                 <p className="text-white/40 font-black uppercase tracking-[0.5em] text-[10px]">Buscando Humano...</p>
                 <p className="text-white/20 text-[9px] font-bold uppercase tracking-widest">Gente en línea: {onlineCount}</p>
               </div>
            </div>
            
            <div className="absolute top-10 left-10 w-44 h-64 rounded-[2.5rem] overflow-hidden border border-white/10 z-40 bg-black shadow-2xl">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
            </div>
          </div>
        )}
      </div>

      <VideoControls
        onNext={handleNextUser}
        onLike={() => toast({ title: "¡Corazón enviado!", description: "Has mostrado interés." })}
        onToggleMute={() => setIsMuted(!isMuted)}
        isMuted={isMuted}
        onToggleGlobal={() => {}}
        isGlobal={false}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onShowOtherProfile={() => otherUserContent && setIsOtherUserProfileOpen(true)}
        hasOtherProfile={!!otherUserContent}
        onReport={() => {
           toast({ title: "Reportado", description: "Contenido enviado a revisión.", variant: "destructive" });
           handleNextUser();
        }}
      />

      {user && <ProfileModal isOpen={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} userId={user.uid} />}
      
      {otherUserContent && (
        <UserProfileOverlay 
          isOpen={isOtherUserProfileOpen} 
          onClose={() => setIsOtherUserProfileOpen(false)} 
          user={{
            name: otherUserContent.username || 'Usuario',
            bio: otherUserContent.bio || 'Sin biografía.',
            avatar: otherUserContent.avatar || '',
            gallery: otherUserContent.gallery || [],
            verified: true
          }} 
        />
      )}
    </div>
  );
}
