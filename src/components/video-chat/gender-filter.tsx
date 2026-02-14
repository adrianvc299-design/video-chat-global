
"use client";

import React from 'react';
import { Button } from '@/components/ui/button';
import { UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GenderFilterProps {
  currentFilter: 'all' | 'male' | 'female';
  onFilterChange: (filter: 'all' | 'male' | 'female') => void;
}

export function GenderFilter({ currentFilter, onFilterChange }: GenderFilterProps) {
  return (
    <div className="absolute top-28 left-8 flex flex-col gap-3 pointer-events-auto z-20">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onFilterChange(currentFilter === 'male' ? 'all' : 'male')}
        className={cn(
          "rounded-2xl h-10 px-4 gap-2 transition-all shadow-xl safe-blur border border-white/10",
          currentFilter === 'male' ? "bg-primary text-white glow-blue border-primary/20" : "bg-black/20 text-white/60 hover:text-white"
        )}
      >
        <span className="text-[10px] font-black uppercase tracking-widest">Chicos</span>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onFilterChange(currentFilter === 'female' ? 'all' : 'female')}
        className={cn(
          "rounded-2xl h-10 px-4 gap-2 transition-all shadow-xl safe-blur border border-white/10",
          currentFilter === 'female' ? "bg-secondary text-white border-secondary/20 shadow-secondary/20" : "bg-black/20 text-white/60 hover:text-white"
        )}
      >
        <span className="text-[10px] font-black uppercase tracking-widest">Chicas</span>
      </Button>
    </div>
  );
}

