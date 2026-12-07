// Shared Firebase setup used by the portfolio (index.html) and the admin console (admin.html).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDR3oUjIpPPwty8kEX4pFQC0DPE5K5TrP8",
  authDomain: "priya-portfolio-7fa34.firebaseapp.com",
  projectId: "priya-portfolio-7fa34",
  storageBucket: "priya-portfolio-7fa34.firebasestorage.app",
  messagingSenderId: "409362497110",
  appId: "1:409362497110:web:912de1ba64d58e966d45f7",
  measurementId: "G-QG8HNGG3CW"
};

// The admin signs in with a USERNAME. Firebase Auth needs an email, so the username is mapped to this
// internal address. Create this user (with your password) in Firebase Console > Authentication.
// The password is NEVER stored in the code. Keep ADMIN_EMAIL identical to the one in firestore.rules.
export const ADMIN_USERNAME = "priyajain";
export const ADMIN_EMAIL = "priyajain@priya-portfolio.admin";

// Store visitor IP addresses in the visit log (set to false to keep only country and city).
export const STORE_IP = true;

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
