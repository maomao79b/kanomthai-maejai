import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC5dzBLBLTvQLWagYyBbaSp57d5p7oPU68",
  authDomain: "kanomthai-maejai.firebaseapp.com",
  projectId: "kanomthai-maejai",
  storageBucket: "kanomthai-maejai.firebasestorage.app",
  messagingSenderId: "512486826221",
  appId: "1:512486826221:web:cc656ef33e77da279c2ce4",
  measurementId: "G-3K1B2QGHR7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
