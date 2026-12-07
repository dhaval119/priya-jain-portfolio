import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";

const firebaseConfig = {
  apiKey: "AIzaSyDR3oUjIpPPwty8kEX4pFQC0DPE5K5TrP8",
  authDomain: "priya-portfolio-7fa34.firebaseapp.com",
  databaseURL: "https://priya-portfolio-7fa34-default-rtdb.firebaseio.com",
  projectId: "priya-portfolio-7fa34",
  storageBucket: "priya-portfolio-7fa34.firebasestorage.app",
  messagingSenderId: "409362497110",
  appId: "1:409362497110:web:912de1ba64d58e966d45f7",
  measurementId: "G-QG8HNGG3CW"
};

export const STORE_IP = false;
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const analytics = typeof window !== "undefined" ? getAnalytics(app) : null;
