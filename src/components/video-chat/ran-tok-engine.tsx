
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

  // Monitor de conexión y Log de Proyecto
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    console.log("[Firebase] Project ID:", firestore?.app.options.projectId);
    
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
  }, [firestore]);

  // Login Anónimo Centralizado
  useEffect(() => {
    if (!isUserLoading && !user && auth && isOnline) {
      console.log("[Auth] Intentando autenticación anónima...");
      signInAnonymously(auth)
        .then((cred) => console.log("[Auth] Éxito. UID:", cred.user.uid))
        .catch((err) => console.error("[Auth] Error 403 o de conexión:", err));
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
        console.error("[Media] Error cámara:", err);
        toast({ variant: 'destructive', title: 'Cámara requerida', description: 'Por favor, activa tu cámara en los ajustes.' });
      });
  }, [hasStarted, toast]);

  // Lógica de Lobby y Matchmaking Reactivo
  useEffect(() => {
    // CRÍTICO: No hacer nada si no hay usuario autenticado o no ha pulsado comenzar
    if (!hasStarted || !user || !firestore || activeMatch || !isOnline) {
      setIsSearching(false);
      return;
    }

    const myId = user.uid;
    console.log("[Lobby] Iniciando presencia para UID:", myId);
    setIsSearching(true);
    
    const lobbyRef = doc(firestore, 'available_users', myId);

    // Heartbeat de Presencia
    const heartbeat = setInterval(() => {
      setDoc(lobbyRef, {
        uid: myId,
        gender: genderFilter,
        lastActive: serverTimestamp(),
        status: 'waiting'
      }, { merge: true })
      .then(() => console.log("[Lobby] Heartbeat enviado OK"))
      .catch(err => console.error("[Lobby] Error 403 al escribir presencia:", err));
    }, 4000);

    // Escuchar Invitaciones de Match
    const qMatches = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', myId),
      limit(1)
    );

    const unsubscribeMatch = onSnapshot(qMatches, async (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        const otherId = matchData.users.find((id: string) => id !== myId);
        
        console.log("[Matchmaking] ¡Invitación recibida! Sala:", matchData.roomId, "Con:", otherId);
        
        if (otherId) {
          getDoc(doc(firestore, 'users', otherId)).then(docSnap => {
            if (docSnap.exists()) setOtherUserContent(docSnap.data());
          });
        }
        
        setActiveMatch({ roomId: matchData.roomId, otherUserId: otherId });
        setIsSearching(false);
        clearInterval(heartbeat);
      }
    }, (err) => console.error("[Matchmaking] Error escuchando matches:", err));

    // Escáner Activo de Candidatos (Búsqueda de otros)
    const matchingScanner = setInterval(async () => {
      if (activeMatch) return;

      console.log("[Matchmaking] Escaneando lobby...");
      const qLobby = query(
        collection(firestore, 'available_users'),
        where('status', '==', 'waiting'),
        limit(5)
      );

      try {
        const snapshot = await getDocs(qLobby);
        const candidates = snapshot.docs.filter(d => d.id !== myId);
        
        console.log("[Matchmaking] Candidatos detectados:", candidates.length);

        if (candidates.length > 0) {
          const targetId = candidates[0].id;
          
          // Lógica Determinista: Solo el UID menor crea la sala para evitar duplicados
          if (myId < targetId) {
            const roomId = `room_${[myId, targetId].sort().join('_')}`;
            console.log("[Matchmaking] Creando sala compartida:", roomId);
            
            await setDoc(doc(firestore, 'matches', roomId), {
              users: [myId, targetId],
              roomId,
              createdAt: serverTimestamp()
            });

            // Marcar ocupado para evitar que otros nos inviten
            updateDoc(doc(firestore, 'available_users', myId), { status: 'busy' }).catch(() => {});
            updateDoc(doc(firestore, 'available_users', targetId), { status: 'busy' }).catch(() => {});
          }
        }
      } catch (e) {
        console.error("[Matchmaking] Error en escáner:", e);
      }
    }, 5000);

    return () => {
      console.log("[Lobby] Finalizando sesión de lobby");
      clearInterval(heartbeat);
      clearInterval(matchingScanner);
      unsubscribeMatch();
      deleteDoc(lobbyRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, genderFilter, isOnline]);

  const handleNextUser = useCallback(() => {
    console.log("[Action] Siguiente usuario...");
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
              className="object-cover opacity-50"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/20 to-black/90" />
          </div>
        )}

        {/* Indicadores de Salud Real */}
        <div className="absolute top-8 left-8 z-50 flex flex-col gap-2">
          <div className="bg-white/5 backdrop-blur-xl border border-white/5 px-4 py-2 rounded-full flex items-center gap-2">
            <Wifi className={cn("h-3 w-3", isOnline ? "text-green-500" : "text-red-500")} />
            <span className="text-[10px] font-bold text-white uppercase tracking-widest">
              {isOnline ? 'Internet OK' : 'Sin Conexión'}
            </span>
          </div>
          <div className="bg-white/5 backdrop-blur-xl border border-white/5 px-4 py-2 rounded-full flex items-center gap-2">
            <div className={cn("h-2 w-2 rounded-full", user ? "bg-primary animate-pulse" : "bg-white/20")} />
            <span className="text-[10px] font-bold text-white uppercase tracking-widest">
              {user ? 'RanTok Listo' : 'Conectando Auth...'}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-12 max-w-sm w-full">
          <div className="space-y-2">
            <h1 className="text-8xl font-black italic tracking-tighter text-white">RanTok</h1>
            <p className="text-white/40 font-bold uppercase tracking-[0.4em] text-[10px]">Video Chat Real</p>
          </div>

          <div className="grid grid-cols-3 gap-3 w-full">
            {(['all', 'male', 'female'] as const).map((t) => (
              <button 
                key={t}
                onClick={() => setGenderFilter(t)}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 h-24 rounded-[2.5rem] transition-all duration-500",
                  genderFilter === t ? "bg-primary text-white shadow-[0_0_40px_rgba(32,136,255,0.4)]" : "bg-white/5 text-white/30 hover:bg-white/10"
                )}
              >
                <User className="h-5 w-5" />
                <span className="text-[9px] font-black uppercase tracking-widest">{t === 'all' ? 'Todos' : t === 'male' ? 'Chicos' : 'Chicas'}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-4 w-full">
            <Button 
              size="lg" 
              className="w-full h-24 rounded-[2.5rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-2xl italic transform active:scale-95 transition-all"
              onClick={() => {
                if (user) {
                  setHasStarted(true);
                } else {
                  toast({ variant: 'destructive', title: 'Espera un momento', description: 'Estamos conectando con el servidor de seguridad...' });
                }
              }}
              disabled={!isOnline || !user}
            >
              COMENZAR
            </Button>
            
            <Button 
              variant="ghost"
              onClick={() => setIsProfileModalOpen(true)}
              className="w-full h-14 rounded-2xl bg-white/5 text-white/60 font-bold uppercase tracking-widest text-[10px] border border-white/5 hover:bg-white/10"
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
            <div className="flex flex-col items-center gap-8 z-10 text-center">
               <Loader2 className="h-14 w-14 text-primary animate-spin" />
               <p className="text-white/40 font-black uppercase tracking-[0.5em] text-[10px]">Buscando compañía...</p>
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
           toast({ title: "Reporte Enviado", description: "Contenido revisado.", variant: "destructive" });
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
