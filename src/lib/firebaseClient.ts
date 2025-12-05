"use client";

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// Prefer environment variables; fall back to the provided config if env vars
// aren't set. It's best to put these values in .env.local for your dev env.
const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "AIzaSyD1Il5tIQJMvriz8fKBksS0tqbI7JXRcso",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "padd-cf353.firebaseapp.com",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "padd-cf353",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "padd-cf353.firebasestorage.app",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "438112972225",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "1:438112972225:web:6967c919468915176ed340",
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ?? "G-P8LM8GCM5B",
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL ?? undefined,
};

const app = initializeApp(firebaseConfig as any);
export const auth = getAuth(app);

export default app;
