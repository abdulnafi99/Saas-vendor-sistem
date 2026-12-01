// Firebase setup — modular SDK loaded from Google's CDN (no build step needed).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup, updatePassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, collection, getDocs,
  query, where, orderBy, limit, serverTimestamp, Timestamp, increment, runTransaction, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Firebase web config is safe to ship in the browser: access is controlled by
// Firestore Security Rules (firestore.rules), not by hiding these values.
export const firebaseConfig = {
  apiKey: "AIzaSyA0iSpudczxHXSBfSxEICF5A6tVXkYy2j8",
  authDomain: "saas-vendor-sistem.firebaseapp.com",
  projectId: "saas-vendor-sistem",
  storageBucket: "saas-vendor-sistem.firebasestorage.app",
  messagingSenderId: "557738586558",
  appId: "1:557738586558:web:8c0443847af09e737f49ef",
  measurementId: "G-ST2BY2CQLK"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup, updatePassword,
  doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, collection, getDocs, query, where, orderBy,
  limit, serverTimestamp, Timestamp, increment, runTransaction, writeBatch
};

// Paths for the signed-in business. Every business keeps its data under
// businesses/{ownerUid}/..., so one customer can never see another's data.
export const bizDoc = (uid) => doc(db, "businesses", uid);
export const bizCol = (uid, name) => collection(db, "businesses", uid, name);
export const bizSub = (uid, name, id) => doc(db, "businesses", uid, name, id);
