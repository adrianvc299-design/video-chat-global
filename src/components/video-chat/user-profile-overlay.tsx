
"use client";

import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import Image from 'next/image';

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
      <DialogContent className="max-w-md w-[90%] rounded-3xl p-0 overflow-hidden border-none bg-background">
        <DialogHeader className="sr-only">
          <DialogTitle>{user.name}'s Profile</DialogTitle>
        </DialogHeader>
        <ScrollArea className="h-[80vh]">
          <div className="relative h-64 w-full">
            <Image
              src={user.avatar}
              alt={user.name}
              fill
              className="object-cover"
              data-ai-hint="portrait"
            />
            <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-background to-transparent">
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-bold text-foreground">{user.name}</h2>
                {user.verified && (
                  <Badge className="bg-primary text-white rounded-full">Verificado</Badge>
                )}
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Biografía</h3>
              <p className="text-foreground leading-relaxed">{user.bio}</p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Galería</h3>
              <div className="grid grid-cols-2 gap-3 pb-6">
                {user.gallery.map((img, i) => (
                  <div key={i} className="relative aspect-square rounded-2xl overflow-hidden bg-muted">
                    <Image
                      src={img}
                      alt={`Gallery ${i}`}
                      fill
                      className="object-cover hover:scale-105 transition-transform duration-500"
                      data-ai-hint="lifestyle"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
