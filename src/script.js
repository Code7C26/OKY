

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

//METODOS DE AUTENTIFICACION
// // Función para iniciar sesión con GitHub

document.addEventListener("DOMContentLoaded", () => {
    const formLogin = document.getElementById("formLogin");
    if (formLogin) {
        formLogin.addEventListener("submit", (e) => {
            e.preventDefault();
            const email = document.getElementById("username").value;
            const pass = document.getElementById("password").value;

            auth.signInWithEmailAndPassword(email, pass)
                .then((userCredential) => {
                    alert("¡Inicio de sesión exitoso!");
                    window.location.href = "index.html";
                })
                .catch((error) => {
                    alert("Error al iniciar sesión: " + error.message);
                });
        });
    }
});

// 2. Iniciar sesión / Registro con Google
function iniciarSesionConGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(provider)
        .then((result) => {
            alert(`¡Bienvenido/a ${result.user.displayName || result.user.email}!`);
            window.location.href = "index.html";
        })
        .catch((error) => {
            alert("Error con Google: " + error.message);
        });
}
