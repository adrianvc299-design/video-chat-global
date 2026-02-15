'use client';
/**
 * Redireccionamos la configuración personalizada a los SDKs oficiales
 * para evitar duplicidad e Internal Server Errors en Next.js 15.
 */
import { initializeFirebase } from '@/firebase';

const services = typeof window !== 'undefined' ? initializeFirebase() : { firebaseApp: null, firestore: null, auth: null };

export const app = services.firebaseApp;
export const db = services.firestore;
export const auth = services.auth;
