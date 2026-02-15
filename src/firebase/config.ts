
'use client';
/**
 * Configuración de Firebase optimizada para Vercel y desarrollo local.
 * Prioriza las variables de entorno para asegurar consistencia en producción.
 */
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyA_tAMUP8ZFuL5a0W7YR7oBLtn_gIGRSgo",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "studio-633549574-318b6.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "studio-633549574-318b6",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "studio-633549574-318b6.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "904268375607",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:904268375607:web:a6a03262bb049b57a801b2",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || ""
};
