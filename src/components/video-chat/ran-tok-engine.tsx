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
  Video,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';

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
  
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isOtherUserProfileOpen, setIsOtherUserProfileOpen] = useState(false);
  const [otherUserContent, setOtherUserContent] = useState<any>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  const bgImage = PlaceHolderImages.find(img => img.id === 'app_bg')?.imageUrl;

  // Monitor de conexión a Internet
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateStatus = () => {
      setIsOnline(navigator.onLine);
      console.log("[Network] Estado de red:", navigator.onLine ? "ONLINE" : "OFFLINE");
    };
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, []);

  // Login Anónimo con logs detallados
  useEffect(() => {
    if (!isUserLoading && !user && auth && isOnline) {
      console.log("[Auth] Intentando autenticación anónima...");
      signInAnonymously(auth)
        .then((cred) => console.log("[Auth] Autenticación exitosa. UID:", cred.user.uid))
        .catch((err) => console.error("[Auth] Error crítico de autenticación:", err));
    } else if (user) {
      console.log("[Auth] Usuario actual detectado:", user.uid);
    }
  }, [isUserLoading, user, auth, isOnline]);

  // Acceso a cámara
  useEffect(() => {
    if (!hasStarted) return;
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then(stream => {
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      })
      .catch((err) => {
        console.error("[Media] Error accediendo a cámara:", err);
        toast({ variant: 'destructive', title: 'Cámara requerida', description: 'Por favor, activa tu cámara en los ajustes del navegador.' });
      });
  }, [hasStarted, toast]);

  // Lógica de Lobby y Matchmaking Reactivo
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch || !isOnline) {
      setIsSearching(false);
      return;
    }

    console.log("[Lobby] Entrando al lobby global. Buscando humanos...");
    setIsSearching(true);
    const myId = user.uid;
    const lobbyRef = doc(firestore, 'available_users', myId);

    // Heartbeat: Indicar que estoy disponible cada 5 segundos
    const heartbeat = setInterval(() => {
      console.log("[Lobby] Enviando heartbeat para:", myId);
      setDoc(lobbyRef, {
        uid: myId,
        gender: genderFilter,
        lastActive: serverTimestamp(),
        status: 'waiting'
      }, { merge: true }).catch(err => console.error("[Lobby] Error escribiendo presencia:", err));
    }, 5000);

    // Escuchar si alguien me ha emparejado
    const qMatches = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', myId),
      limit(1)
    );

    const unsubscribeMatch = onSnapshot(qMatches, async (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        const otherId = matchData.users.find((id: string) => id !== myId);
        
        console.log("[Matchmaking] ¡Match detectado! Sala:", matchData.roomId, "Con:", otherId);
        
        if (otherId) {
          try {
            const userDoc = await getDoc(doc(firestore, 'users', otherId));
            if (userDoc.exists()) {
              setOtherUserContent(userDoc.data());
            }
          } catch (e) {
            console.warn("[Matchmaking] No se pudo cargar el perfil del otro usuario");
          }
        }
        
        setActiveMatch({ roomId: matchData.roomId, otherUserId: otherId });
        setIsSearching(false);
        clearInterval(heartbeat);
        deleteDoc(lobbyRef).catch(() => {});
      }
    });

    // Escáner de matching activo: Intentar emparejar con otros en el lobby
    const matchingScanner = setInterval(async () => {
      if (activeMatch) return;

      console.log("[Matchmaking] Escaneando lobby en busca de candidatos...");
      const thirtySecondsAgo = new Date(Date.now() - 30000);
      const qLobby = query(
        collection(firestore, 'available_users'),
        where('status', '==', 'waiting'),
        limit(10)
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
          // Determinismo: Solo el ID menor crea el documento de match para evitar colisiones
          if (myId < targetId) {
            const roomId = `room_${[myId, targetId].sort().join('_')}`;
            console.log("[Matchmaking] Creando sala determinista:", roomId);
            
            await setDoc(doc(firestore, 'matches', roomId), {
              users: [myId, targetId],
              roomId,
              createdAt: serverTimestamp()
            });

            // Actualizar estados a 'busy' para que otros no intenten emparejarnos
            updateDoc(doc(firestore, 'available_users', myId), { status: 'busy' }).catch(() => {});
            updateDoc(doc(firestore, 'available_users', targetId), { status: 'busy' }).catch(() => {});
          }
        }
      } catch (e) {
        console.error("[Matchmaking] Error durante el escaneo del lobby:", e);
      }
    }, 4000);

    return () => {
      console.log("[Lobby] Saliendo del lobby");
      clearInterval(heartbeat);
      clearInterval(matchingScanner);
      unsubscribeMatch();
      deleteDoc(lobbyRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, genderFilter, isOnline]);

  const handleNextUser = useCallback(() => {
    console.log("[Action] Saltando usuario actual...");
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
        {bgImage && (
          <div className="absolute inset-0 z-0">
            <Image 
              src={bgImage} 
              alt="RanTok Background" 
              fill 
              className="object-cover opacity-50 grayscale-[0.3]"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/30 to-black/90" />
          </div>
        )}

        {/* Indicadores de Salud de la Aplicación */}
        <div className="absolute top-8 left-8 z-50 flex gap-4">
          <div className="bg-white/5 backdrop-blur-xl border border-white/5 px-4 py-2 rounded-full flex items-center gap-2">
            <Wifi className={cn("h-3 w-3", isOnline ? "text-green-500" : "text-red-500")} />
            <span className="text-[10px] font-bold text-white uppercase tracking-tighter">
              {isOnline ? 'Internet OK' : 'Offline'}
            </span>
          </div>
          <div className="bg-white/5 backdrop-blur-xl border border-white/5 px-4 py-2 rounded-full flex items-center gap-2">
            <Loader2 className={cn("h-3 w-3", areServicesAvailable && user ? "text-primary" : "text-white/20 animate-spin")} />
            <span className="text-[10px] font-bold text-white uppercase tracking-tighter">
              {areServicesAvailable && user ? 'Servidor RanTok OK' : 'Conectando...'}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-10 max-w-sm w-full">
          <div className="relative">
             <div className="w-48 h-48 rounded-full border-4 border-white/10 bg-primary/10 flex items-center justify-center backdrop-blur-3xl shadow-[0_0_80px_rgba(32,136,255,0.3)]">
                <div className="absolute inset-0 border-2 border-primary/40 rounded-full animate-radar" />
                <Video className="h-20 w-20 text-white" />
             </div>
          </div>

          <div className="space-y-1">
            <h1 className="text-7xl font-black italic tracking-tighter text-white drop-shadow-2xl">RanTok</h1>
            <p className="text-white/60 font-bold uppercase tracking-[0.3em] text-[10px]">Video Chat Real</p>
          </div>

          <div className="grid grid-cols-3 gap-4 w-full">
            {(['all', 'male', 'female'] as const).map((t) => (
              <button 
                key={t}
                onClick={() => setGenderFilter(t)}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 h-24 rounded-[2rem] transition-all border-2 duration-300 backdrop-blur-xl",
                  genderFilter === t ? "bg-primary border-primary shadow-xl scale-105 z-20" : "bg-white/5 border-white/5 text-white/40"
                )}
              >
                <User className={cn("h-6 w-6", genderFilter === t ? "text-white" : "text-white/40")} />
                <span className="text-[9px] font-bold uppercase tracking-widest">{t === 'all' ? 'Todos' : t === 'male' ? 'Chicos' : 'Chicas'}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-4 w-full">
            <Button 
              size="lg" 
              className="w-full h-20 rounded-[2rem] text-2xl font-black bg-primary hover:bg-primary/90 shadow-2xl italic uppercase transform active:scale-95 transition-transform"
              onClick={() => {
                if (user) {
                  setHasStarted(true);
                } else {
                  toast({ variant: 'destructive', title: 'Error de conexión', description: 'Esperando respuesta del servidor Firebase...' });
                }
              }}
              disabled={!isOnline || !areServicesAvailable || !user}
            >
              Comenzar Ahora
            </Button>
            
            <Button 
              variant="ghost"
              size="lg"
              onClick={() => setIsProfileModalOpen(true)}
              className="w-full h-14 rounded-2xl bg-white/10 text-white font-bold uppercase tracking-widest text-[10px] hover:bg-white/20 border border-white/5"
            >
              <User className="mr-2 h-4 w-4" /> Mi Perfil
            </Button>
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
               <Loader2 className="h-12 w-12 text-primary animate-spin" />
               <p className="text-white/40 font-bold uppercase tracking-[0.5em] text-[10px]">Buscando a alguien nuevo...</p>
            </div>
            
            <div className="absolute top-10 left-10 w-44 h-64 rounded-[2.5rem] overflow-hidden border border-white/10 z-40 bg-black shadow-2xl">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
            </div>
          </div>
        )}
      </div>

      <VideoControls
        onNext={handleNextUser}
        onLike={() => toast({ title: "¡Te gusta!", description: "Has enviado un corazón." })}
        onToggleMute={() => setIsMuted(!isMuted)}
        isMuted={isMuted}
        onToggleGlobal={() => setIsGlobal(!isGlobal)}
        isGlobal={isGlobal}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onShowOtherProfile={() => otherUserContent && setIsOtherUserProfileOpen(true)}
        hasOtherProfile={!!otherUserContent}
        onReport={() => {
           toast({ title: "Reporte Enviado", description: "El contenido será revisado.", variant: "destructive" });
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