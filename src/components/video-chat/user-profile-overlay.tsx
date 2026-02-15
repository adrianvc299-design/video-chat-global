
"use client";

import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import Image from 'next/image';
import { User } from 'lucide-react';

interface UserProfileOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  user: {
    name: string;
    bio: string;
    avatar: string;
    gallery: string[];
    verified: boolean;
  };
}

export function UserProfileOverlay({ isOpen, onClose, user }: UserProfileOverlayProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[92%] rounded-[2.5rem] p-0 overflow-hidden border-none bg-slate-900 text-white shadow-2xl">
        <DialogHeader className="sr-only">
          <DialogTitle>{user.name}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="h-[75vh]">
          {/* Header Image */}
          <div className="relative h-72 w-full">
            {user.avatar ? (
              <Image
                src={user.avatar}
                alt={user.name}
                fill
                className="object-cover"
                data-ai-hint="portrait"
              />
            ) : (
              <div className="w-full h-full bg-white/5 flex items-center justify-center">
                <User className="h-20 w-20 text-white/10" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-8">
              <div className="flex items-center gap-3">
                <h2 className="text-3xl font-bold tracking-tight">{user.name}</h2>
                {user.verified && (
                  <Badge className="bg-primary/20 text-primary border-none text-[10px] px-3">Activo</Badge>
                )}
              </div>
            </div>
          </div>

          <div className="p-8 pt-2 space-y-8">
            {/* Bio */}
            {user.bio && (
              <div className="space-y-3">
                <h3 className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em]">Sobre mí</h3>
                <p className="text-white/80 leading-relaxed text-sm">{user.bio}</p>
              </div>
            )}

            {/* Gallery Grid */}
            {user.gallery && user.gallery.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em]">Galería</h3>
                <div className="grid grid-cols-2 gap-3 pb-8">
                  {user.gallery.map((img, i) => (
                    <div key={i} className="relative aspect-square rounded-[1.5rem] overflow-hidden bg-white/5">
                      <Image
                        src={img}
                        alt=""
                        fill
                        className="object-cover hover:scale-105 transition-transform duration-500"
                        data-ai-hint="lifestyle"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
