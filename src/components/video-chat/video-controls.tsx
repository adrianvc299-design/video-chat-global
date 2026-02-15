
"use client";

import React from 'react';
import { Button } from '@/components/ui/button';
import { 
  Mic, 
  MicOff, 
  PhoneOff, 
  User, 
  Globe, 
  Settings,
  Heart,
  SkipForward,
  Eye,
  Camera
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
            "rounded-full px-6 h-12 gap-3 transition-all duration-500 bg-white/5 text-white/60 border border-white/5 shadow-2xl backdrop-blur-md",
            isGlobal ? "bg-primary/20 text-primary border-primary/20" : ""
          )}
        >
          <Globe className="h-4 w-4" />
          <span className="text-[9px] font-bold uppercase tracking-widest">{isGlobal ? 'Global' : 'Local'}</span>
        </Button>
        
        <div className="flex gap-3">
          {hasOtherProfile && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onShowOtherProfile}
              className="rounded-full px-6 h-12 gap-3 bg-white/10 text-white border border-white/5 shadow-2xl backdrop-blur-md hover:bg-white/20"
            >
              <Eye className="h-4 w-4 text-primary" />
              <span className="text-[9px] font-bold uppercase tracking-widest">Ver perfil</span>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full bg-white/5 text-white/40 border border-white/5 h-12 w-12 hover:bg-white/10 shadow-2xl backdrop-blur-md"
              >
                <Settings className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-[1.5rem] p-3 bg-slate-900/95 border-white/5 mt-3 shadow-2xl backdrop-blur-xl">
              <DropdownMenuItem onClick={onOpenProfile} className="rounded-xl gap-3 h-12 cursor-pointer font-bold uppercase text-[9px] tracking-widest text-white/60 hover:text-white">
                <User className="h-4 w-4" />
                <span>Mi Perfil</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-xl gap-3 h-12 cursor-pointer font-bold uppercase text-[9px] tracking-widest text-white/60 hover:text-white">
                <Camera className="h-4 w-4" />
                <span>Cámara</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/5 my-2" />
              <DropdownMenuItem asChild className="rounded-xl gap-3 h-12 cursor-pointer text-white/20 hover:text-white/40 font-bold uppercase text-[9px] tracking-widest">
                <a href="/admin">Panel Admin</a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Controles Inferiores */}
      <div className="flex flex-col items-center gap-8 pointer-events-auto pb-8">
        <div className="flex items-center gap-5">
           <Button
            variant="ghost"
            size="icon"
            onClick={onToggleMute}
            className={cn(
              "rounded-full h-16 w-16 bg-white/5 border border-white/5 shadow-2xl backdrop-blur-md transition-all",
              isMuted ? "text-red-500 bg-red-500/10 border-red-500/20" : "text-white/40 hover:text-white"
            )}
          >
            {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </Button>

          <Button
            variant="destructive"
            size="icon"
            className="rounded-full h-24 w-24 bg-red-600 hover:bg-red-500 shadow-2xl transition-all active:scale-90 border-4 border-white/10 group"
            onClick={onNext}
          >
            <PhoneOff className="h-9 w-9 group-hover:rotate-12 transition-transform" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onLike}
            className="rounded-full bg-white/5 text-white/40 h-16 w-16 border border-white/5 hover:text-primary transition-all shadow-2xl backdrop-blur-md group"
          >
            <Heart className="h-7 w-7 group-active:scale-125 transition-transform" />
          </Button>
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-2 text-white/20">
             <SkipForward className="h-3 w-3" />
             <span className="text-[9px] font-bold tracking-[0.3em] uppercase">Desliza para saltar</span>
          </div>
        </div>
      </div>
    </div>
  );
}
