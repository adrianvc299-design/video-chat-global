'use client';
/**
 * Redirección de servicios de Firebase para asegurar estabilidad en el cliente.
 * Se utiliza el inicializador centralizado para evitar errores 500.
 */
import { initializeFirebase } from '@/firebase';

const services = typeof window !== 'undefined' ? initializeFirebase() : { firebaseApp: null, firestore: null, auth: null };

export const app = services.firebaseApp;
export const db = services.firestore;
export const auth = services.auth;
