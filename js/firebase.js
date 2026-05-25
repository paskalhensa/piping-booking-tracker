import { initializeApp } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-app.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, addDoc, getDocs, updateDoc, doc, deleteDoc
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";
import {
  getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDDosVb2d6Z1cQvTOMURf4Dpiix_p-4itk",
  authDomain: "piping-booking-tracker.firebaseapp.com",
  projectId: "piping-booking-tracker",
  storageBucket: "piping-booking-tracker.firebasestorage.app",
  messagingSenderId: "6319069925",
  appId: "1:6319069925:web:33c1a40d4e6401572b520c"
};

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

export {
  db, auth, provider,
  collection, addDoc, getDocs, updateDoc, doc, deleteDoc,
  onAuthStateChanged, signInWithPopup, signOut
};
