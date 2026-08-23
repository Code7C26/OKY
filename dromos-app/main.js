import { registrarUsuarioDePrueba } from "./registro.js";

console.log("¡El archivo principal main.js se ha cargado con éxito en el navegador!");

// Ejecutamos tu función de prueba para crear el usuario sin costo en tu plan Spark
registrarUsuarioDePrueba();
import { registrarUsuario } from "./registro.js";

// 1. Obtenemos el formulario desde el HTML
const formulario = document.getElementById("registroForm");

// 2. Escuchamos cuando el usuario hace clic en "Registrarse" (evento submit)
formulario.addEventListener("submit", (event) => {
  event.preventDefault(); // Evita que la página se recargue automáticamente

  // 3. Capturamos los valores que el usuario escribió
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  // 4. Ejecutamos el registro con los datos reales sin costo bajo tu plan Spark
  registrarUsuario(email, password);
});
