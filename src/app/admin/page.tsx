
"use client";

import React, { useState } from 'react';
import { AdminDashboard } from '@/components/admin/admin-dashboard';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Lock } from 'lucide-react';

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'admin123') { // Simple simulation as requested
      setIsAuthenticated(true);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-3xl shadow-2xl">
          <div className="text-center">
            <div className="mx-auto h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Lock className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-3xl font-bold text-foreground">Admin Access</h2>
            <p className="text-muted-foreground mt-2">Enter credentials to supervise RanTok</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              type="password"
              placeholder="Admin Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl h-12"
            />
            <Button type="submit" className="w-full h-12 rounded-xl text-lg font-semibold bg-primary hover:bg-primary/90">
              Unlock Dashboard
            </Button>
          </form>
          <div className="text-center">
             <a href="/" className="text-primary hover:underline text-sm font-medium">Back to RanTok</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AdminDashboard />
    </div>
  );
}
