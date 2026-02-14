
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
  MoreVertical,
  Heart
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
            "rounded-full px-5 h-11 gap-2 transition-all duration-500 safe-blur border border-white/10 shadow-xl",
            isGlobal ? "bg-primary text-white glow-blue" : "bg-white/10 text-white hover:bg-white/20"
          )}
        >
          <Globe className="h-4 w-4" />
          <span className="text-xs font-bold uppercase tracking-widest">{isGlobal ? 'MODO GLOBAL' : 'RANTOK SERVER'}</span>
        </Button>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full bg-white/10 safe-blur text-white border border-white/10 h-12 w-12 hover:bg-white/20 shadow-xl transition-all"
            >
              <Settings className="h-6 w-6" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-[2rem] p-3 safe-blur border-white/10 mt-2">
            <DropdownMenuItem onClick={onOpenProfile} className="rounded-2xl gap-3 h-12 cursor-pointer font-medium">
              <User className="h-5 w-5 text-primary" />
              <span>Ver Perfil Detallado</span>
            </DropdownMenuItem>
            <DropdownMenuItem className="rounded-2xl gap-3 h-12 cursor-pointer font-medium">
              <RefreshCw className="h-5 w-5 text-secondary" />
              <span>Rotar Cámara</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/10" />
            <DropdownMenuItem asChild className="rounded-2xl gap-3 h-12 cursor-pointer text-white/40 hover:text-white">
              <a href="/admin">
                <ShieldCheck className="h-5 w-5" />
                <span>Modo Supervisor</span>
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Controles Inferiores */}
      <div className="flex flex-col items-center gap-8 pointer-events-auto pb-10">
        <div className="flex items-center gap-5">
           <Button
            variant="ghost"
            size="icon"
            onClick={onToggleMute}
            className={cn(
              "rounded-full h-14 w-14 safe-blur transition-all border border-white/10",
              isMuted ? "bg-red-500/20 text-red-500" : "bg-white/10 text-white"
            )}
          >
            {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </Button>

          <Button
            variant="destructive"
            size="icon"
            className="rounded-full h-20 w-20 glow-destructive shadow-2xl transition-all active:scale-90 border-4 border-white/20"
            onClick={onNext}
          >
            <PhoneOff className="h-10 w-10" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onLike}
            className="rounded-full bg-white/10 safe-blur text-white h-14 w-14 border border-white/10 hover:bg-primary/20 hover:text-primary transition-all group"
          >
            <Heart className="h-7 w-7 group-active:scale-150 transition-transform fill-current text-primary" />
          </Button>
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-1.5 animate-bounce">
            <div className="w-1.5 h-1.5 bg-white rounded-full" />
            <div className="w-1.5 h-1.5 bg-white/60 rounded-full" />
            <div className="w-1.5 h-1.5 bg-white/30 rounded-full" />
          </div>
          <span className="text-white/40 text-[9px] font-black tracking-[0.4em] uppercase">Desliza para saltar</span>
        </div>
      </div>
    </div>
  );
}
