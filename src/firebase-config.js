const firebaseConfig = {
  apiKey: "AIzaSyAEvZcJE99JdJRdM_8Q1topvHCuFFMrkmg",
  authDomain: "oky-web.firebaseapp.com",
  projectId: "oky-web",
  storageBucket: "oky-web.firebasestorage.app",
  messagingSenderId: "678346617096",
  appId: "1:678346617096:web:3ed14036e685c1c8b1fcbd",
  measurementId: "G-BLBGS7751Z"
};

// Inicializar Firebase
const app = firebase.initializeApp(firebaseConfig);

// Inicializar servicios para usar en script.js
const auth = firebase.auth();
const db = firebase.firestore();

// Exponer en `window` para acceso desde scripts en la página
window.firebaseApp = app;
window.firebaseAuth = auth;
window.db = db;