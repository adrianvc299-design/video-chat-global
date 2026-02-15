
"use client";

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useFirebase } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Camera, Plus, Trash2, User, ImageIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
}

export function ProfileModal({ isOpen, onClose, userId }: ProfileModalProps) {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({
    username: '',
    bio: '',
    avatar: '',
    gallery: [] as string[],
    gender: 'all' as 'male' | 'female' | 'all'
  });

  const [newImageUrl, setNewImageUrl] = useState('');

  useEffect(() => {
    if (isOpen && firestore && userId) {
      const fetchProfile = async () => {
        const docRef = doc(firestore, 'users', userId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setProfile({
            username: data.username || '',
            bio: data.bio || '',
            avatar: data.avatar || '',
            gallery: data.gallery || [],
            gender: data.gender || 'all'
          });
        }
      };
      fetchProfile();
    }
  }, [isOpen, firestore, userId]);

  const handleSave = async () => {
    if (!firestore || !userId) return;
    
    setLoading(true);
    try {
      await setDoc(doc(firestore, 'users', userId), {
        ...profile,
        id: userId,
        updatedAt: new Date()
      }, { merge: true });
      toast({ title: "Perfil actualizado", description: "Tus cambios se han guardado correctamente." });
      onClose();
    } catch (error) {
      toast({ title: "Error", description: "No se pudo guardar el perfil.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const addGalleryImage = () => {
    if (newImageUrl && !profile.gallery.includes(newImageUrl)) {
      setProfile(prev => ({ ...prev, gallery: [...prev.gallery, newImageUrl] }));
      setNewImageUrl('');
    }
  };

  const removeGalleryImage = (url: string) => {
    setProfile(prev => ({ ...prev, gallery: prev.gallery.filter(img => img !== url) }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[95%] rounded-[2rem] bg-slate-900 border-white/5 text-white overflow-hidden p-0 shadow-2xl">
        <div className="p-8 space-y-8 max-h-[85vh] overflow-y-auto scrollbar-hide">
          <DialogHeader className="text-center">
            <DialogTitle className="text-xl font-bold tracking-tight">Mi Perfil</DialogTitle>
          </DialogHeader>

          {/* Avatar Section */}
          <div className="flex flex-col items-center gap-4">
            <div className="relative group">
              <Avatar className="h-24 w-24 border-2 border-primary/20 p-1 bg-white/5">
                <AvatarImage src={profile.avatar} className="object-cover rounded-full" />
                <AvatarFallback className="bg-white/5">
                  <User className="h-10 w-10 text-white/20" />
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="w-full space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-white/40 ml-1">URL de Foto de Perfil</Label>
              <Input
                placeholder="https://..."
                value={profile.avatar}
                onChange={e => setProfile(prev => ({ ...prev, avatar: e.target.value }))}
                className="bg-white/5 border-white/5 rounded-xl h-11 text-sm focus:ring-primary/50"
              />
            </div>
          </div>

          {/* Info Section */}
          <div className="space-y-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-white/40 ml-1">Nombre o Alias</Label>
              <Input
                placeholder="¿Cómo quieres que te llamen?"
                value={profile.username}
                onChange={e => setProfile(prev => ({ ...prev, username: e.target.value }))}
                className="bg-white/5 border-white/5 rounded-xl h-11 text-sm focus:ring-primary/50"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-white/40 ml-1">Sobre mí</Label>
              <Textarea
                placeholder="Cuéntales algo interesante..."
                value={profile.bio}
                onChange={e => setProfile(prev => ({ ...prev, bio: e.target.value }))}
                className="bg-white/5 border-white/5 rounded-xl min-h-[80px] text-sm resize-none focus:ring-primary/50"
              />
            </div>

            {/* Gallery Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-white/40 ml-1">Galería de Fotos</Label>
                <span className="text-[10px] text-white/20">{profile.gallery.length} fotos</span>
              </div>
              
              <div className="flex gap-2">
                <Input
                  placeholder="Pegar URL de imagen..."
                  value={newImageUrl}
                  onChange={e => setNewImageUrl(e.target.value)}
                  className="bg-white/5 border-white/5 rounded-xl h-11 text-sm"
                />
                <Button onClick={addGalleryImage} size="icon" className="h-11 w-11 rounded-xl bg-primary/20 text-primary hover:bg-primary/30 shrink-0">
                  <Plus className="h-5 w-5" />
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-4">
                {profile.gallery.map((url, index) => (
                  <div key={index} className="relative group aspect-square rounded-xl overflow-hidden bg-white/5">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeGalleryImage(url)}
                      className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-4 w-4 text-white" />
                    </button>
                  </div>
                ))}
                {profile.gallery.length === 0 && (
                  <div className="col-span-3 py-8 flex flex-col items-center justify-center border-2 border-dashed border-white/5 rounded-2xl text-white/10">
                    <ImageIcon className="h-8 w-8 mb-2" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Tu galería está vacía</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 bg-white/[0.02] border-t border-white/5 flex gap-3">
          <Button variant="ghost" onClick={onClose} className="flex-1 rounded-xl h-12 text-[10px] font-bold uppercase tracking-widest text-white/40 hover:bg-white/5">
            Cerrar
          </Button>
          <Button onClick={handleSave} disabled={loading} className="flex-1 rounded-xl bg-primary h-12 text-[10px] font-bold uppercase tracking-widest">
            {loading ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
