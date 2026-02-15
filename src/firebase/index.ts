'use client';

import { firebaseConfig } from './config';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

/**
 * Inicialización segura de Firebase para Next.js 15 Client-Side.
 * Configura la persistencia a nivel de sesión del navegador para evitar usuarios compartidos entre pestañas.
 */
export function initializeFirebase() {
  if (typeof window === 'undefined') {
    return { firebaseApp: null, auth: null, firestore: null };
  }

  try {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    const auth = getAuth(app);
    const firestore = getFirestore(app);

    // Configuramos la persistencia para que se borre al cerrar la pestaña o ventana
    setPersistence(auth, browserSessionPersistence).catch(err => {
      console.error("[Firebase] Error configurando persistencia:", err);
    });

    return { firebaseApp: app, auth, firestore };
  } catch (error) {
    console.error("[Firebase] Error crítico en inicialización:", error);
    return { firebaseApp: null, auth: null, firestore: null };
  }
}

export * from './provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './non-blocking-updates';
export * from './non-blocking-login';
export * from './errors';
export * from './error-emitter';
