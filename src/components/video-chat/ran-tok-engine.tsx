"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { VideoControls } from './video-controls';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { 
  Loader2,
  User,
  CheckCircle2,
  Camera,
  Wifi,
  WifiOff,
  Globe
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
  limit
} from 'firebase/firestore';

export default function RanTokEngine() {
  const { auth, firestore, areServicesAvailable } = useFirebase();
  const { user } = useUser();
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [activeMatch, setActiveMatch] = useState<{roomId: string} | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  // Monitor de internet
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setIsOnline(navigator.onLine);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // 1. Auth anónima
  useEffect(() => {
    if (hasStarted && !user && auth) {
      signInAnonymously(auth).catch((err) => {
        console.error("Auth error:", err);
      });
    }
  }, [hasStarted, user, auth]);

  // 2. Cámara
  useEffect(() => {
    if (!hasStarted) return;
    
    const enableCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (selfVideoRef.current) selfVideoRef.current.srcObject = stream;
      } catch (err) {
        toast({
          variant: 'destructive',
          title: 'Acceso Denegado',
          description: 'Necesitamos tu cámara para que RanTok funcione.',
        });
      }
    };
    enableCamera();
  }, [hasStarted, toast]);

  // 3. Sistema de Matching Reactivo
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch) {
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const myId = user.uid;
    const lobbyRef = doc(firestore, 'available_users', myId);

    // Entrar al lobby
    setDoc(lobbyRef, {
      uid: myId,
      gender: genderFilter,
      lastActive: serverTimestamp(),
      status: 'waiting'
    }, { merge: true });

    // Escuchar si alguien nos empareja
    const qMatches = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', myId)
    );

    const unsubscribeMatch = onSnapshot(qMatches, (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        setActiveMatch({ roomId: matchData.roomId });
        deleteDoc(lobbyRef).catch(() => {});
      }
    });

    // Bucle de búsqueda activa
    const scanner = setInterval(async () => {
      if (activeMatch) return;

      const qLobby = query(
        collection(firestore, 'available_users'),
        where('status', '==', 'waiting'),
        limit(5)
      );

      try {
        const lobbySnapshot = await getDocs(qLobby);
        const others = lobbySnapshot.docs.filter(d => d.id !== myId);
        
        if (others.length > 0) {
          const target = others[0];
          const otherId = target.id;

          // El ID menor crea la sala para evitar duplicados
          if (myId < otherId) {
            const roomId = `room_${[myId, otherId].sort().join('_')}`;
            const matchRef = doc(firestore, 'matches', roomId);
            
            await setDoc(matchRef, {
              users: [myId, otherId],
              roomId,
              createdAt: serverTimestamp()
            });

            // Marcar ocupados
            setDoc(doc(firestore, 'available_users', myId), { status: 'busy' }, { merge: true });
            setDoc(doc(firestore, 'available_users', otherId), { status: 'busy' }, { merge: true });
          }
        }
      } catch (e) {
        // Silently handle errors
      }
    }, 2000);

    return () => {
      unsubscribeMatch();
      clearInterval(scanner);
      deleteDoc(lobbyRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, genderFilter]);

  const handleNextUser = useCallback(() => {
    setActiveMatch(null);
  }, []);

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-black flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
        {/* Indicadores de Conexión */}
        <div className="absolute top-6 left-6 z-50 flex items-center gap-4">
          <div className="flex items-center gap-2 bg-black/40 backdrop-blur-xl px-4 py-2 rounded-full border border-white/10">
            {isOnline ? <Wifi className="h-3 w-3 text-green-500" /> : <WifiOff className="h-3 w-3 text-red-500" />}
            <span className="text-[10px] font-bold text-white/60 uppercase tracking-tighter">
              {isOnline ? 'Internet OK' : 'Sin Internet'}
            </span>
          </div>
          <div className="flex items-center gap-2 bg-black/40 backdrop-blur-xl px-4 py-2 rounded-full border border-white/10">
            <div className={cn("w-2 h-2 rounded-full", areServicesAvailable ? "bg-green-500 animate-pulse" : "bg-yellow-500")} />
            <span className="text-[10px] font-bold text-white/60 uppercase tracking-tighter">
              {areServicesAvailable ? 'Servidor Online' : 'Conectando Servidor...'}
            </span>
          </div>
        </div>

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full opacity-20 bg-[radial-gradient(circle_at_center,_var(--primary)_0%,_transparent_70%)]" />
        
        <div className="relative z-10 flex flex-col items-center gap-10 max-w-sm w-full">
          <div className="relative">
             <div className="w-48 h-48 rounded-full border border-white/10 bg-white/5 flex items-center justify-center backdrop-blur-3xl shadow-[0_0_80px_rgba(32,136,255,0.3)]">
                <div className="absolute inset-0 border border-primary/40 rounded-full animate-radar" />
                <div className="absolute top-0 right-4 bg-red-600 text-[10px] font-black px-2 py-0.5 rounded-sm animate-pulse uppercase">LIVE</div>
                <Camera className="h-20 w-20 text-primary" />
             </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-8xl font-black italic tracking-tighter text-white">RanTok</h1>
            <p className="text-primary font-black uppercase tracking-[0.3em] text-[10px]">Video Chat Real Global</p>
          </div>

          <div className="grid grid-cols-3 gap-4 w-full">
            {['all', 'male', 'female'].map((t) => (
              <button 
                key={t}
                onClick={() => setGenderFilter(t as any)}
                className={cn(
                  "flex flex-col items-center justify-center gap-2 h-24 rounded-3xl transition-all border",
                  genderFilter === t ? "bg-primary border-primary/50 shadow-lg scale-105" : "bg-white/5 border-white/5 hover:bg-white/10"
                )}
              >
                <User className="h-6 w-6 text-white" />
                <span className="text-[9px] font-black uppercase text-white/80">
                  {t === 'all' ? 'TODOS' : t === 'male' ? 'CHICOS' : 'CHICAS'}
                </span>
              </button>
            ))}
          </div>

          <Button 
            size="lg" 
            className="w-full h-24 rounded-[2.5rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-2xl italic uppercase group"
            onClick={() => setHasStarted(true)}
            disabled={!isOnline}
          >
            {isOnline ? 'COMENZAR AHORA' : 'CONECTANDO...'}
          </Button>

          <div className="flex items-center gap-2 text-white/20">
             <Globe className="h-3 w-3" />
             <span className="text-[10px] font-bold uppercase tracking-widest">Conecta con el Mundo</span>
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
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=${isMuted}&interfaceConfig.TOOLBAR_BUTTONS=[]`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; autoplay"
            />
            <div className="absolute top-8 right-8 z-50">
               <div className="bg-green-600/90 backdrop-blur-xl px-6 py-3 rounded-2xl text-[11px] font-black text-white flex items-center gap-3 shadow-2xl">
                 <CheckCircle2 className="h-5 w-5" />
                 USUARIO REAL CONECTADO
               </div>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center bg-slate-900">
            <div className="flex flex-col items-center gap-6 z-10">
               <Loader2 className="h-12 w-12 text-primary animate-spin" />
               <p className="text-white/30 font-black uppercase tracking-[0.4em] text-[10px]">
                 {isSearching ? "Buscando otros dispositivos..." : "Iniciando conexión..."}
               </p>
               {!isOnline && (
                 <p className="text-red-500 text-xs font-bold uppercase animate-pulse">Sin conexión a Internet</p>
               )}
            </div>
            
            <div className="absolute top-10 left-10 w-44 h-64 rounded-[2.5rem] overflow-hidden border-2 border-white/10 z-40 bg-black/40 backdrop-blur-2xl shadow-2xl">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
              <div className="absolute bottom-4 left-0 right-0 text-center">
                 <span className="text-[8px] font-black text-white/40 uppercase tracking-widest">Tu cámara</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <VideoControls
        onNext={handleNextUser}
        onLike={() => {
           toast({ title: "¡Te gusta!", description: "Corazón enviado." });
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
