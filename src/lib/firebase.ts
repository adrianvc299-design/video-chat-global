'use client';
/**
 * Redireccionamos la configuración personalizada a los SDKs oficiales
 * para evitar duplicidad e Internal Server Errors.
 */
import { initializeFirebase } from '@/firebase';

const services = typeof window !== 'undefined' ? initializeFirebase() : null;

export const app = services?.firebaseApp;
export const db = services?.firestore;
export const auth = services?.auth;
