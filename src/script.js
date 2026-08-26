// --- 1. MENÚ Y NAVEGACIÓN DE LA PÁGINA ---
var desplegar = document.querySelectorAll('.desplegar, #desplegar');
var oculto = document.querySelectorAll('.oculto, #oculto');
var mostrarOcultarNav = document.getElementById('mostrarOcultarNav');
var nav = document.getElementById('nav');

// Desplegables
for (let x = 0; x < desplegar.length; x++) {
    if (desplegar[x] && oculto[x]) {
        desplegar[x].addEventListener('click', function () {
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

// Menú lateral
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

// --- 2. MÉTODOS DE AUTENTICACIÓN ---

// A. Iniciar sesión tradicional (Correo y Contraseña)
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

// B. Iniciar sesión / Registro con Google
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

// C. Iniciar sesión / Registro con Teléfono
function iniciarSesionConTelefono() {
    const numeroTelefono = prompt("Ingresa tu número de teléfono con código de país (ej. +5491123456789):");
    
    if (!numeroTelefono) return;

    const appVerifier = window.recaptchaVerifier;

    auth.signInWithPhoneNumber(numeroTelefono, appVerifier)
        .then((confirmationResult) => {
            // El SMS se envió correctamente. Solicita el código de 6 dígitos al usuario.
            const codigo = prompt("Ingresa el código de 6 dígitos enviado a tu teléfono:");
            
            if (codigo) {
                return confirmationResult.confirm(codigo);
            }
        })
        .then((result) => {
            alert(`¡Bienvenido/a ${result.user.phoneNumber}!`);
            window.location.href = "index.html";
        })
        .catch((error) => {
            alert("Error con el Teléfono: " + error.message);
            // Reiniciar reCAPTCHA en caso de error
            if (window.recaptchaVerifier) {
                window.recaptchaVerifier.render().then(widgetId => recaptchaVerifier.reset(widgetId));
            }
        });
}