import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// Your web app's Firebase configuration
// Get these values from Firebase Console: Project Settings > General > Your apps > Web app
const firebaseConfig = {
  apiKey: "AIzaSyCrcsQiNhNx5U0U_nImpyXTfd7eQi91XJM",
  authDomain: "to-do-app-134.firebaseapp.com",
  projectId: "to-do-app-134",
  storageBucket: "to-do-app-134.firebasestorage.app",
  messagingSenderId: "1044419012966",
  appId: "1:1044419012966:web:ac62c404f70ec5351b00a7"
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app)

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app)

export default app
