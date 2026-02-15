"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { VideoControls } from './video-controls';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { 
  Loader2,
  User,
  Camera,
  Wifi,
  WifiOff,
  Globe,
  ShieldAlert,
  Server
} from 'lucide-react';
import { Button } from '@/components/ui/button';

// Firebase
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
  updateDoc
} from 'firebase/firestore';

export default function RanTokEngine() {
  const { auth, firestore, areServicesAvailable } = useFirebase();
  const { user, isUserLoading } = useUser();
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [activeMatch, setActiveMatch] = useState<{roomId: string} | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  // Monitor de internet y estado de servicios
  useEffect(() => {
    const updateOnlineStatus = () => {
      setIsOnline(navigator.onLine);
      if (!navigator.onLine) setConnectionError("Sin conexión a Internet");
      else setConnectionError(null);
    };

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
    };
  }, []);

  // Auth anónima robusta
  useEffect(() => {
    if (!isUserLoading && !user && auth && isOnline) {
      signInAnonymously(auth).catch(() => {
        setConnectionError("Error de autenticación");
      });
    }
  }, [isUserLoading, user, auth, isOnline]);

  // Gestión de Cámara
  useEffect(() => {
    if (!hasStarted) return;
    
    const enableCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      } catch (err) {
        toast({
          variant: 'destructive',
          title: 'Cámara Desconectada',
          description: 'Por favor habilita el acceso a la cámara.',
        });
      }
    };
    enableCamera();
  }, [hasStarted, toast]);

  // MOTOR DE MATCHING DETERMINISTA
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch || !isOnline) {
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const myId = user.uid;
    const lobbyRef = doc(firestore, 'available_users', myId);

    // Registro en el Servidor
    const register = async () => {
      try {
        await setDoc(lobbyRef, {
          uid: myId,
          gender: genderFilter,
          lastActive: serverTimestamp(),
          status: 'waiting'
        }, { merge: true });
      } catch (e) {
        setConnectionError("Error de registro en servidor");
      }
    };
    register();

    // Escuchar matches asignados
    const qMatches = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', myId),
      limit(1)
    );

    const unsubscribeMatch = onSnapshot(qMatches, (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        setActiveMatch({ roomId: matchData.roomId });
        setIsSearching(false);
        deleteDoc(lobbyRef).catch(() => {});
      }
    }, () => {
      setConnectionError("Error de señalización");
    });

    // Escáner de Lobby (Buscamos a alguien que esté 'waiting')
    const scanner = setInterval(async () => {
      if (activeMatch || !isOnline) return;

      const qLobby = query(
        collection(firestore, 'available_users'),
        where('status', '==', 'waiting'),
        limit(10)
      );

      try {
        const snapshot = await getDocs(qLobby);
        const candidates = snapshot.docs.filter(d => d.id !== myId);
        
        if (candidates.length > 0) {
          const target = candidates[0].data();
          const targetId = target.uid;

          // El ID menor lexicográficamente crea la sala para evitar colisiones
          if (myId < targetId) {
            const roomId = `rantok_${[myId, targetId].sort().join('_')}`;
            const matchRef = doc(firestore, 'matches', roomId);
            
            await setDoc(matchRef, {
              users: [myId, targetId],
              roomId,
              createdAt: serverTimestamp()
            });
            
            // Marcamos ambos como ocupados
            await updateDoc(doc(firestore, 'available_users', myId), { status: 'busy' });
            await updateDoc(doc(firestore, 'available_users', targetId), { status: 'busy' });
          }
        }
      } catch (e) {}
    }, 1500);

    return () => {
      unsubscribeMatch();
      clearInterval(scanner);
      deleteDoc(lobbyRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, genderFilter, isOnline]);

  const handleNextUser = useCallback(() => {
    if (activeMatch && firestore) {
      deleteDoc(doc(firestore, 'matches', activeMatch.roomId)).catch(() => {});
    }
    setActiveMatch(null);
    setIsSearching(true);
  }, [activeMatch, firestore]);

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-black flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
        {/* Indicadores de Salud de Red */}
        <div className="absolute top-8 left-8 right-8 z-50 flex justify-between items-center">
          <div className="flex gap-4">
            <div className="bg-black/40 backdrop-blur-xl border border-white/10 px-4 py-2 rounded-full flex items-center gap-3">
              {isOnline ? <Wifi className="h-3 w-3 text-green-500" /> : <WifiOff className="h-3 w-3 text-red-500" />}
              <span className="text-[10px] font-black text-white/80 uppercase tracking-tighter">
                {isOnline ? 'Internet OK' : 'Offline'}
              </span>
            </div>
            <div className="bg-black/40 backdrop-blur-xl border border-white/10 px-4 py-2 rounded-full flex items-center gap-3">
              <Server className={cn("h-3 w-3", areServicesAvailable ? "text-green-500" : "text-yellow-500")} />
              <span className="text-[10px] font-black text-white/80 uppercase tracking-tighter">
                {areServicesAvailable ? 'Servidor RanTok OK' : 'Conectando Servidor...'}
              </span>
            </div>
          </div>
          
          {connectionError && (
            <div className="bg-red-500/10 border border-red-500/30 px-4 py-2 rounded-full flex items-center gap-3">
              <ShieldAlert className="h-3 w-3 text-red-500" />
              <span className="text-[10px] font-black text-red-500 uppercase tracking-tighter">{connectionError}</span>
            </div>
          )}
        </div>

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full opacity-30 bg-[radial-gradient(circle_at_center,_var(--primary)_0%,_transparent_70%)]" />
        
        <div className="relative z-10 flex flex-col items-center gap-12 max-w-sm w-full">
          <div className="relative">
             <div className="w-56 h-56 rounded-full border border-white/10 bg-white/5 flex items-center justify-center backdrop-blur-3xl shadow-[0_0_100px_rgba(32,136,255,0.4)]">
                <div className="absolute inset-0 border-2 border-primary/40 rounded-full animate-radar" />
                <div className="absolute top-0 right-4 bg-red-600 text-[10px] font-black px-3 py-1 rounded-sm animate-pulse uppercase tracking-widest shadow-xl">LIVE</div>
                <Camera className="h-28 w-28 text-primary" />
             </div>
          </div>

          <div className="space-y-4">
            <h1 className="text-9xl font-black italic tracking-tighter text-white drop-shadow-2xl">RanTok</h1>
            <p className="text-primary font-black uppercase tracking-[0.4em] text-[11px] bg-primary/10 py-1.5 px-6 rounded-full inline-block">Conexión Global Real</p>
          </div>

          <div className="grid grid-cols-3 gap-4 w-full">
            {(['all', 'male', 'female'] as const).map((t) => (
              <button 
                key={t}
                onClick={() => setGenderFilter(t)}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 h-28 rounded-[2.5rem] transition-all border duration-300",
                  genderFilter === t ? "bg-primary border-primary/50 shadow-2xl scale-110 z-20" : "bg-white/5 border-white/10 hover:bg-white/10 text-white/40"
                )}
              >
                <User className={cn("h-7 w-7", genderFilter === t ? "text-white" : "text-white/40")} />
                <span className="text-[10px] font-black uppercase tracking-widest">
                  {t === 'all' ? 'TODOS' : t === 'male' ? 'CHICOS' : 'CHICAS'}
                </span>
              </button>
            ))}
          </div>

          <Button 
            size="lg" 
            className="w-full h-24 rounded-[3rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-[0_20px_50px_rgba(32,136,255,0.4)] italic uppercase transition-all active:scale-95 disabled:opacity-50"
            onClick={() => setHasStarted(true)}
            disabled={!isOnline || !areServicesAvailable}
          >
            {isOnline && areServicesAvailable ? 'COMENZAR AHORA' : 'CARGANDO...'}
          </Button>

          <div className="flex items-center gap-3 text-white/30">
             <Globe className="h-4 w-4" />
             <span className="text-[10px] font-black uppercase tracking-[0.3em]">Red de Señalización Activa</span>
          </div>
        </div>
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
            <div className="absolute top-8 right-8 z-50">
               <div className="bg-green-600/90 backdrop-blur-2xl px-8 py-4 rounded-3xl text-[12px] font-black text-white flex items-center gap-4 shadow-[0_20px_40px_rgba(0,0,0,0.5)] border border-white/10">
                 <div className="w-3 h-3 bg-white rounded-full animate-pulse" />
                 CONECTADO
               </div>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center bg-[#0a0f1d]">
            <div className="flex flex-col items-center gap-8 z-10 p-10 bg-black/20 rounded-[4rem] backdrop-blur-xl border border-white/5">
               <div className="relative">
                 <Loader2 className="h-16 w-16 text-primary animate-spin" />
                 <div className="absolute inset-0 border-4 border-primary/20 rounded-full" />
               </div>
               <div className="text-center space-y-2">
                 <p className="text-white font-black uppercase tracking-[0.5em] text-[11px]">
                   {isSearching ? "Buscando usuarios..." : "Sincronizando..."}
                 </p>
                 <p className="text-white/20 text-[9px] uppercase tracking-widest font-bold">Lobby Global RanTok</p>
               </div>
            </div>
            
            <div className="absolute top-10 left-10 w-48 h-72 rounded-[3rem] overflow-hidden border-2 border-white/20 z-40 bg-black/40 backdrop-blur-3xl shadow-2xl">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-0 right-0 text-center">
                 <span className="text-[9px] font-black text-white/60 uppercase tracking-widest">Vista Previa</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <VideoControls
        onNext={handleNextUser}
        onLike={() => {
           toast({ title: "¡Me gusta!", description: "Corazón enviado." });
        }}
        onToggleMute={() => setIsMuted(!isMuted)}
        isMuted={isMuted}
        onToggleGlobal={() => setIsGlobal(!isGlobal)}
        isGlobal={isGlobal}
        onOpenProfile={() => {}}
        onReport={() => {
           toast({ title: "Reportado", description: "Enviado a revisión.", variant: "destructive" });
           handleNextUser();
        }}
      />
    </div>
  );
}
