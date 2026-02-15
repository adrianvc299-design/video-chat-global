"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { VideoControls } from './video-controls';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { 
  Video, 
  Loader2,
  User,
  CheckCircle2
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
  serverTimestamp
} from 'firebase/firestore';

export default function RanTokEngine() {
  const { auth, firestore } = useFirebase();
  const { user } = useUser();
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [activeMatch, setActiveMatch] = useState<{roomId: string} | null>(null);
  
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  // 1. Auth anónima ultra-rápida
  useEffect(() => {
    if (hasStarted && !user && auth) {
      signInAnonymously(auth).catch(() => {});
    }
  }, [hasStarted, user, auth]);

  // 2. Acceso a cámara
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
          title: 'Cámara requerida',
          description: 'Por favor, permite el acceso para conectar.',
        });
      }
    };
    enableCamera();
  }, [hasStarted, toast]);

  // 3. Motor de Matching Real
  useEffect(() => {
    if (!hasStarted || !user || !firestore || activeMatch) return;

    const myId = user.uid;
    const lobbyRef = doc(firestore, 'available_users', myId);

    // Registro en el servidor
    setDoc(lobbyRef, {
      uid: myId,
      gender: genderFilter,
      timestamp: Date.now(),
      status: 'waiting'
    });

    // Escuchar otros usuarios esperando
    const qLobby = query(
      collection(firestore, 'available_users'),
      where('status', '==', 'waiting')
    );

    const unsubscribeLobby = onSnapshot(qLobby, (snapshot) => {
      const others = snapshot.docs.filter(d => d.id !== myId);
      if (others.length > 0) {
        const target = others[0];
        // El ID menor crea la sala para evitar duplicados
        if (myId < target.id) {
          const roomId = `room_${[myId, target.id].sort().join('_')}`;
          const matchRef = doc(firestore, 'matches', roomId);
          
          setDoc(matchRef, {
            users: [myId, target.id],
            roomId,
            createdAt: serverTimestamp()
          });

          // Marcar a ambos como ocupados
          setDoc(doc(firestore, 'available_users', myId), { status: 'busy' }, { merge: true });
          setDoc(doc(firestore, 'available_users', target.id), { status: 'busy' }, { merge: true });
        }
      }
    });

    // Escuchar mis matches entrantes
    const qMatch = query(
      collection(firestore, 'matches'),
      where('users', 'array-contains', myId)
    );

    const unsubscribeMatch = onSnapshot(qMatch, (snapshot) => {
      if (!snapshot.empty) {
        const matchData = snapshot.docs[0].data();
        setActiveMatch({ roomId: matchData.roomId });
        deleteDoc(lobbyRef).catch(() => {});
      }
    });

    return () => {
      unsubscribeLobby();
      unsubscribeMatch();
      deleteDoc(lobbyRef).catch(() => {});
    };
  }, [hasStarted, user, firestore, activeMatch, genderFilter]);

  const handleNextUser = useCallback(() => {
    setIsTransitioning(true);
    setActiveMatch(null);
    setTimeout(() => setIsTransitioning(false), 800);
  }, []);

  if (!hasStarted) {
    return (
      <div className="h-screen w-full bg-black flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full opacity-20 bg-[radial-gradient(circle_at_center,_var(--primary)_0%,_transparent_70%)]" />
        <div className="relative z-10 flex flex-col items-center gap-12 max-w-sm w-full">
          <div className="relative">
             <div className="w-48 h-48 rounded-full border border-white/10 bg-white/5 flex items-center justify-center backdrop-blur-3xl shadow-[0_0_80px_rgba(32,136,255,0.3)]">
                <div className="absolute inset-0 border border-primary/40 rounded-full animate-radar" />
                <div className="absolute top-0 right-4 bg-red-600 text-[10px] font-black px-2 py-0.5 rounded-sm animate-pulse uppercase">LIVE</div>
                <Video className="h-20 w-20 text-primary" />
             </div>
          </div>
          <h1 className="text-8xl font-black italic tracking-tighter text-white">RanTok</h1>
          <div className="grid grid-cols-3 gap-4 w-full">
            {['all', 'male', 'female'].map((t) => (
              <button 
                key={t}
                onClick={() => setGenderFilter(t as any)}
                className={cn(
                  "flex flex-col items-center justify-center gap-2 h-28 rounded-3xl transition-all border",
                  genderFilter === t ? "bg-primary border-primary/50 shadow-lg scale-105" : "bg-white/5 border-white/5"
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
            className="w-full h-24 rounded-[2.5rem] text-3xl font-black bg-primary hover:bg-primary/90 shadow-2xl italic uppercase"
            onClick={() => setHasStarted(true)}
          >
            CONECTAR AHORA
          </Button>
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
              src={`https://meet.jit.si/${activeMatch.roomId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=${isMuted}`} 
              className="w-full h-full border-none"
              allow="camera; microphone; fullscreen; autoplay"
            />
            <div className="absolute top-8 right-8 z-50">
               <div className="bg-green-600/90 backdrop-blur-xl px-6 py-3 rounded-2xl text-[11px] font-black text-white flex items-center gap-3 shadow-2xl">
                 <CheckCircle2 className="h-5 w-5" />
                 USUARIO REAL
               </div>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center bg-slate-900">
            <div className="flex flex-col items-center gap-6">
               <Loader2 className="h-12 w-12 text-primary animate-spin" />
               <p className="text-white/30 font-black uppercase tracking-[0.4em] text-[10px]">Buscando personas reales...</p>
            </div>
            <div className="absolute top-10 left-10 w-44 h-64 rounded-[2.5rem] overflow-hidden border-2 border-white/10 z-40 bg-black/40 backdrop-blur-2xl">
              <video ref={selfVideoRef} className="w-full h-full object-cover -scale-x-100" autoPlay muted playsInline />
            </div>
          </div>
        )}
      </div>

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
    </div>
  );
}
