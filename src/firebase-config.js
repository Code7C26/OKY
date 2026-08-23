import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js"; //"arrancar" la conexión entre tu aplicación web y los servidores de Google Firebase. 
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";//permite gestionar cuentas de usuario: iniciar sesión, registrarse, verificar correos o cerrar sesión.
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";//Permite guardar, leer, editar y eliminar datos (como listas de estudiantes, empresas o vacantes) en la base de datos Firestore.
const firebaseConfig = {
  apiKey: "TU_API_KEY",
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
<<<<<<< HEAD
const auth = firebase.auth();
const db = firebase.firestore();

// Exponer en `window` para acceso desde scripts en la página
window.firebaseApp = app;
window.firebaseAuth = auth;
window.db = db;
=======
const auth = getAuth(app);
const db = firebase.firestore();
>>>>>>> origin
