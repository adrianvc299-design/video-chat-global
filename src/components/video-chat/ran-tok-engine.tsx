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
  getDoc
} from 'firebase/firestore';

export default function RanTokEngine() {
  const { auth, firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [activeMatch, setActiveMatch] = useState<{roomId: string, otherUserId?: string} | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [onlineCount, setOnlineCount] = useState(0);
  
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isOtherUserProfileOpen, setIsOtherUserProfileOpen] = useState(false);
  const [otherUserContent, setOtherUserContent] = useState<any>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  const bgImage = PlaceHolderImages.find(img => img.id === 'app_bg')?.imageUrl;

  // 1. Monitor de Conexión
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

  // 2. FORZAR NUEVA SESIÓN ANÓNIMA AL CARGAR (Sin persistencia entre pestañas)
  useEffect(() => {
    if (!auth) return;
    
    const forceNewSession = async () => {
      console.log("[Auth] Iniciando flujo de sesión única...");
      try {
        // 1. Aseguramos que la persistencia sea solo para esta pestaña
        await setPersistence(auth, browserSessionPersistence);
        
        // 2. Forzamos el logout para garantizar un UID nuevo incluso al recargar
        if (auth.currentUser) {
          await signOut(auth);
          console.log("[Auth] Sesión previa cerrada para garantizar limpieza.");
        }
        
        // 3. Nueva entrada anónima
        const cred = await signInAnonymously(auth);
        console.log("[Auth] ¡ÉXITO! Nueva sesión anónima creada. UID:", cred.user.uid);
      } catch (err) {
        console.error("[Auth] Error en el flujo de sesión forzada:", err);
      }
    };

    forceNewSession();
  }, [auth]);

  // 3. Contador de usuarios reales (No fake)
  useEffect(() => {
    if (!firestore) return;
    
    const lobbyCollection = collection(firestore, 'available_users');
    const unsubscribe = onSnapshot(lobbyCollection, (snapshot) => {
      // Contamos los documentos reales en la colección de usuarios disponibles
      setOnlineCount(snapshot.size);
      console.log("[Stats] Usuarios reales en línea:", snapshot.size);
    });

    return () => unsubscribe();
  }, [firestore]);

  // 4. Acceso a cámara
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

  // 5. Lógica de Lobby y Matchmaking (Solo tras Auth y Inicio)
  useEffect(() => {
    // CRÍTICO: No iniciar nada si no hay usuario autenticado o no ha pulsado comenzar
    if (!hasStarted || !user || !firestore || activeMatch || !isOnline) {
      setIsSearching(false);
      return;
    }

    const myId = user.uid;
    console.log("[Lobby] Registrando presencia fresca para el UID:", myId);
    setIsSearching(true);
    
    const lobbyRef = doc(firestore, 'available_users', myId);

    // Escribir presencia inicial y mantenerla
    const updatePresencia = async () => {
      try {
        await setDoc(lobbyRef, {
          uid: myId,
          gender: genderFilter,
          status: 'waiting',
          lastActive: serverTimestamp()
        }, { merge: true });
      } catch (err) {
        console.error("[Lobby] Error al escribir presencia:", err);
      }
    };

    updatePresencia();
    const heartbeat = setInterval(updatePresencia, 4000);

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
        
        console.log("[Matchmaking] ¡Encontrado! Conectando a sala:", matchData.roomId);
        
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

    // Escáner de Candidatos (Solo el UID menor crea la sala para evitar duplicidad)
    const matchingScanner = setInterval(async () => {
      if (activeMatch) return;

      const qLobby = query(
        collection(firestore, 'available_users'),
        where('status', '==', 'waiting'),
        limit(5)
      );

      try {
        const snapshot = await getDocs(qLobby);
        const candidates = snapshot.docs.filter(d => d.id !== myId);
        
        if (candidates.length > 0) {
          const targetId = candidates[0].id;
          
          if (myId < targetId) { 
            const roomId = `room_${[myId, targetId].sort().join('_')}`;
            console.log("[Matchmaking] Generando sala compartida:", roomId);
            
            await setDoc(doc(firestore, 'matches', roomId), {
              users: [myId, targetId],
              roomId,
              createdAt: serverTimestamp()
            });

            await updateDoc(doc(firestore, 'available_users', myId), { status: 'busy' });
            await updateDoc(doc(firestore, 'available_users', targetId), { status: 'busy' });
          }
        }
      } catch (e) {
        console.error("[Matchmaking] Error en escáner de red:", e);
      }
    }, 5000);

    return () => {
      console.log("[Lobby] Abandonando búsqueda y limpiando presencia.");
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

        <div className="absolute top-8 left-8 z-50 flex flex-col gap-2">
          <div className="bg-white/5 backdrop-blur-xl border border-white/5 px-4 py-2 rounded-full flex items-center gap-2">
            <Wifi className={cn("h-3 w-3", isOnline ? "text-green-500" : "text-red-500")} />
            <span className="text-[10px] font-bold text-white uppercase tracking-widest">
              {isOnline ? 'Internet OK' : 'Sin Conexión'}
            </span>
          </div>
          <div className="bg-white/5 backdrop-blur-xl border border-white/5 px-4 py-2 rounded-full flex items-center gap-2">
            <Users className="h-3 w-3 text-primary" />
            <span className="text-[10px] font-bold text-white uppercase tracking-widest">
              {onlineCount} PERSONAS EN LÍNEA
            </span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-12 max-w-sm w-full">
          <div className="space-y-2">
            <h1 className="text-8xl font-black italic tracking-tighter text-white">RanTok</h1>
            <p className="text-white/40 font-bold uppercase tracking-[0.4em] text-[10px]">Video Chat Real</p>
          </div>

          <div className="flex flex-col gap-4 w-full">
            <Button 
              size="lg" 
              className="w-full h-24 rounded-[2.5rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-2xl italic transform active:scale-95 transition-all"
              onClick={() => {
                if (user) {
                  setHasStarted(true);
                } else {
                  toast({ variant: 'destructive', title: 'Cargando...', description: 'Espera un momento a que generemos tu sesión de seguridad.' });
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
               <p className="text-white/40 font-black uppercase tracking-[0.5em] text-[10px]">Buscando...</p>
               <div className="px-4 py-2 bg-white/5 rounded-full border border-white/5">
                 <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
                   Hay {onlineCount} personas esperando
                 </span>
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
        onLike={() => toast({ title: "¡Te gusta!", description: "Has enviado un corazón." })}
        onToggleMute={() => setIsMuted(!isMuted)}
        isMuted={isMuted}
        onToggleGlobal={() => setIsGlobal(!isGlobal)}
        isGlobal={isGlobal}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onShowOtherProfile={() => otherUserContent && setIsOtherUserProfileOpen(true)}
        hasOtherProfile={!!otherUserContent}
        onReport={() => {
           toast({ title: "Reportado", description: "Contenido revisado.", variant: "destructive" });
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
