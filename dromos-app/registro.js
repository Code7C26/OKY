// Importamos 'auth' desde tu archivo de configuración local
import { auth } from "./firebase.js";
// Importamos la función de registro oficial de Firebase
import { createUserWithEmailAndPassword } from "firebase/auth";



// Ahora la función recibe (email, password) dinámicamente
export function registrarUsuario(email, password) {
  createUserWithEmailAndPassword(auth, email, password)
    .then((userCredential) => {
      console.log("¡Éxito! Usuario creado con el UID:", userCredential.user.uid);
      alert("¡Usuario registrado con éxito!");
    })
    .catch((error) => {
      console.error("Error al registrar:", error.message);
      alert("Error: " + error.message);
    });
}


