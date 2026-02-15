
'use client';

import { firebaseConfig } from './config';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';

/**
 * Inicialización de Firebase blindada para Next.js 15.
 * Garantiza que NO se ejecute en el servidor para evitar Error 500 en Vercel.
 */
export function initializeFirebase() {
  // Verificación estricta de entorno de cliente
  if (typeof window === 'undefined') {
    return { firebaseApp: null, auth: null, firestore: null };
  }

  try {
    let app: FirebaseApp;
    const existingApps = getApps();
    
    if (existingApps.length === 0) {
      app = initializeApp(firebaseConfig);
    } else {
      app = getApp();
    }
    
    const auth = getAuth(app);
    const firestore = getFirestore(app);

    return {
      firebaseApp: app,
      auth,
      firestore
    };
  } catch (error) {
    // Falla silenciosa en caso de error de inicialización
    return { firebaseApp: null, auth: null, firestore: null };
  }
}

// Re-exports de utilidades del cliente
export * from './provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './non-blocking-updates';
export * from './non-blocking-login';
export * from './errors';
export * from './error-emitter';
