'use client';
/**
 * Acceso seguro a los servicios de Firebase para evitar errores SSR.
 */
import { initializeFirebase } from '@/firebase';

const services = typeof window !== 'undefined' ? initializeFirebase() : { firebaseApp: null, firestore: null, auth: null };

export const app = services.firebaseApp;
export const db = services.firestore;
export const auth = services.auth;
