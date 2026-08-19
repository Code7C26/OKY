// Importamos 'auth' desde firebase-config.js y las funciones de inicio de sesión de Firebase
import { auth } from './firebase-config.js';
import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
// Usamos clases (.desplegar, .oculto) en lugar de IDs duplicados
var desplegar = document.querySelectorAll('.desplegar, #desplegar');
var oculto = document.querySelectorAll('.oculto, #oculto');
var mostrarOcultarNav = document.getElementById('mostrarOcultarNav');
var nav = document.getElementById('nav');

// Recorremos los elementos
for (let x = 0; x < desplegar.length; x++) {
    if (desplegar[x] && oculto[x]) {
        desplegar[x].addEventListener('click', function () {
            // Evaluamos el estado individual de CADA elemento
            let estaAbierto = oculto[x].classList.contains('mostrar');

            if (!estaAbierto) {
                oculto[x].classList.add('mostrar');
                oculto[x].classList.remove('oculto');

                desplegar[x].classList.add('arriba');
                desplegar[x].classList.remove('abajo');
            } else {
                oculto[x].classList.remove('mostrar');
                oculto[x].classList.add('oculto');

                desplegar[x].classList.remove('arriba');
                desplegar[x].classList.add('abajo');
            }
        });
    }
}

// Menú de navegación
if (mostrarOcultarNav && nav) {
    let vanNav = true;
    mostrarOcultarNav.addEventListener('click', function () {
        if (vanNav) {
            nav.classList.remove('ocultarSeccionNav');
            vanNav = false;
        } else {
            nav.classList.add('ocultarSeccionNav');
            vanNav = true;
        }
    });
}