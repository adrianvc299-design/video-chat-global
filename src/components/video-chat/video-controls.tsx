
"use client";

import React from 'react';
import { Button } from '@/components/ui/button';
import { 
  Flag, 
  Mic, 
  MicOff, 
  PhoneOff, 
  RefreshCw, 
  User, 
  Globe, 
  ShieldCheck, 
  Settings,
  Heart,
  SkipForward,
  Eye
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

interface VideoControlsProps {
  onNext: () => void;
  onLike: () => void;
  onToggleMute: () => void;
  isMuted: boolean;
  onToggleGlobal: () => void;
  isGlobal: boolean;
  onOpenProfile: () => void;
  onShowOtherProfile?: () => void;
  hasOtherProfile?: boolean;
  onReport: () => void;
}

export function VideoControls({
  onNext,
  onLike,
  onToggleMute,
  isMuted,
  onToggleGlobal,
  isGlobal,
  onOpenProfile,
  onShowOtherProfile,
  hasOtherProfile,
  onReport
}: VideoControlsProps) {
  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-8">
      {/* Barra Superior */}
      <div className="flex justify-between items-start pointer-events-auto">
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleGlobal}
          className={cn(
            "rounded-full px-6 h-12 gap-3 transition-all duration-500 safe-blur border border-white/10 shadow-2xl",
            isGlobal ? "bg-blue-600 text-white shadow-blue-600/40" : "bg-white/10 text-white hover:bg-white/20"
          )}
        >
          <Globe className="h-4 w-4" />
          <span className="text-[10px] font-black uppercase tracking-[0.2em]">{isGlobal ? 'RED GLOBAL' : 'RANTOK SERVER'}</span>
        </Button>
        
        <div className="flex gap-4">
          {hasOtherProfile && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onShowOtherProfile}
              className="rounded-full px-6 h-12 gap-3 safe-blur bg-primary text-white border border-white/10 shadow-2xl hover:bg-primary/90"
            >
              <Eye className="h-4 w-4" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em]">Ver Perfil Real</span>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full bg-white/10 safe-blur text-white border border-white/10 h-12 w-12 hover:bg-white/20 shadow-2xl transition-all"
              >
                <Settings className="h-6 w-6" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-[2rem] p-4 safe-blur bg-slate-900/90 border-white/10 mt-3 shadow-2xl">
              <DropdownMenuItem onClick={onOpenProfile} className="rounded-2xl gap-3 h-14 cursor-pointer font-bold uppercase text-[10px] tracking-widest hover:bg-white/10 text-white">
                <User className="h-5 w-5 text-blue-500" />
                <span>Mi Perfil RanTok</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-2xl gap-3 h-14 cursor-pointer font-bold uppercase text-[10px] tracking-widest hover:bg-white/10 text-white">
                <RefreshCw className="h-5 w-5 text-green-500" />
                <span>Cambiar Cámara</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/5 my-2" />
              <DropdownMenuItem asChild className="rounded-2xl gap-3 h-14 cursor-pointer text-white/30 hover:text-white font-bold uppercase text-[10px] tracking-widest">
                <a href="/admin">
                  <ShieldCheck className="h-5 w-5" />
                  <span>Modo Supervisor</span>
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Controles Inferiores */}
      <div className="flex flex-col items-center gap-10 pointer-events-auto pb-12">
        <div className="flex items-center gap-6">
           <Button
            variant="ghost"
            size="icon"
            onClick={onToggleMute}
            className={cn(
              "rounded-full h-16 w-16 safe-blur transition-all border border-white/10 shadow-2xl",
              isMuted ? "bg-red-500/20 text-red-500 border-red-500/30" : "bg-white/10 text-white hover:bg-white/20"
            )}
          >
            {isMuted ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </Button>

          <Button
            variant="destructive"
            size="icon"
            className="rounded-full h-24 w-24 bg-red-600 hover:bg-red-500 shadow-[0_0_50px_rgba(220,38,38,0.5)] transition-all active:scale-90 border-4 border-white/20 group"
            onClick={onNext}
          >
            <PhoneOff className="h-10 w-10 group-hover:rotate-12 transition-transform" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onLike}
            className="rounded-full bg-white/10 safe-blur text-white h-16 w-16 border border-white/10 hover:bg-blue-600/30 hover:text-blue-400 transition-all shadow-2xl group"
          >
            <Heart className="h-8 w-8 group-active:scale-150 transition-transform fill-current text-blue-500" />
          </Button>
        </div>

        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 bg-white rounded-full animate-bounce [animation-delay:-0.3s]" />
            <div className="w-1.5 h-1.5 bg-white/60 rounded-full animate-bounce [animation-delay:-0.15s]" />
            <div className="w-1.5 h-1.5 bg-white/30 rounded-full animate-bounce" />
          </div>
          <div className="flex items-center gap-2 text-white/40">
             <SkipForward className="h-3 w-3" />
             <span className="text-[10px] font-black tracking-[0.4em] uppercase">Siguiente para saltar</span>
          </div>
        </div>
      </div>
    </div>
  );
}
