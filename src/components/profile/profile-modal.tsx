
"use client";

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useFirebase } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Camera, Image as ImageIcon, Plus, Trash2, User as UserIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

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
    if (!profile.username.trim()) {
      toast({ title: "Error", description: "El nombre de usuario es obligatorio.", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      await setDoc(doc(firestore, 'users', userId), {
        ...profile,
        id: userId,
        updatedAt: new Date()
      }, { merge: true });
      toast({ title: "Perfil Guardado", description: "Tu perfil real ha sido actualizado." });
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
      <DialogContent className="max-w-md w-[95%] rounded-[2rem] safe-blur bg-slate-900/95 border-white/10 text-white overflow-hidden p-0">
        <div className="p-8 space-y-6 max-h-[80vh] overflow-y-auto custom-scrollbar">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter flex items-center gap-3">
              <UserIcon className="h-6 w-6 text-primary" /> Mi Perfil RanTok
            </DialogTitle>
            <DialogDescription className="text-white/40 font-bold uppercase text-[10px] tracking-widest">
              Configura tu identidad real para otros humanos
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-white/60">Nombre de Usuario</Label>
              <Input
                placeholder="Tu apodo real..."
                value={profile.username}
                onChange={e => setProfile(prev => ({ ...prev, username: e.target.value }))}
                className="bg-white/5 border-white/10 rounded-xl h-12"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-white/60">Biografía</Label>
              <Textarea
                placeholder="Cuéntale al mundo quién eres..."
                value={profile.bio}
                onChange={e => setProfile(prev => ({ ...prev, bio: e.target.value }))}
                className="bg-white/5 border-white/10 rounded-xl min-h-[100px]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-white/60">URL del Avatar (Opcional)</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="https://ejemplo.com/mi-foto.jpg"
                  value={profile.avatar}
                  onChange={e => setProfile(prev => ({ ...prev, avatar: e.target.value }))}
                  className="bg-white/5 border-white/10 rounded-xl h-12"
                />
              </div>
            </div>

            <div className="space-y-4">
              <Label className="text-[10px] font-black uppercase tracking-widest text-white/60">Mi Galería de Fotos</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="URL de foto para tu galería..."
                  value={newImageUrl}
                  onChange={e => setNewImageUrl(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl h-12"
                />
                <Button onClick={addGalleryImage} size="icon" className="h-12 w-12 rounded-xl bg-primary">
                  <Plus className="h-6 w-6" />
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-4">
                {profile.gallery.map((url, index) => (
                  <div key={index} className="relative group aspect-square rounded-xl overflow-hidden bg-white/5 border border-white/10">
                    <img src={url} alt={`Gallery ${index}`} className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeGalleryImage(url)}
                      className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-5 w-5 text-red-500" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 bg-white/5 border-t border-white/10 flex gap-4">
          <Button variant="ghost" onClick={onClose} className="flex-1 rounded-xl text-[10px] font-black uppercase tracking-widest text-white/40 hover:bg-white/5">
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={loading} className="flex-1 rounded-xl bg-primary h-12 font-black uppercase tracking-widest italic">
            {loading ? 'Guardando...' : 'Guardar Perfil'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
