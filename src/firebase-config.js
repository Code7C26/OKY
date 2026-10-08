const firebaseConfig = {
  apiKey: "AIzaSyAEvZcJE99JdJRdM_8Q1topvHCuFFMrkmg",
  authDomain: "oky-web.firebaseapp.com",
  projectId: "oky-web",
  storageBucket: "oky-web.firebasestorage.app",
  messagingSenderId: "678346617096",
  appId: "1:678346617096:web:3ed14036e685c1c8b1fcbd",
  measurementId: "G-BLBGS7751Z",
  appCheckSiteKey: "6LfhS-UtAAAAAHY8FCtL-fZWJtMdSVmNxFAL0kv5"
};

// Inicializar Firebase (Compatibilidad global)
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();