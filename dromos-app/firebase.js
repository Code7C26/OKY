// 1. Importamos las funciones necesarias del SDK de Firebase
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth"; // <--- Importamos el módulo de autenticación

// 2. Coordenadas de conexión únicas de tu proyecto
const firebaseConfig = {
  apiKey: "AIzaSyDAVXZ_FRTlgtpNSEyvB5gETEzznGmRLaM",
  authDomain: "oky-dromos.firebaseapp.com",
  projectId: "oky-dromos",
  storageBucket: "oky-dromos.firebasestorage.app",
  messagingSenderId: "989324315609",
  appId: "1:989324315609:web:74fc169ee20c462a1c27c8",
  measurementId: "G-4LXT46SEG3"
};

// 3. Inicializamos la conexión principal de Firebase
const app = initializeApp(firebaseConfig);

// 4. Inicializamos el servicio de Autenticación pasándole la conexión "app"
const auth = getAuth(app);

// 5. Exportamos "auth" para poder usarlo en tus pantallas de Login y Registro
export { app, auth };


