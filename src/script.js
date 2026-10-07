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

// --- 2. REGISTRO DE USUARIOS ---
// Función para guardar / actualizar los datos del usuario en Firestore
function guardarUsuarioEnFirestore(user, tipoUsuario) {
    if (!user) return;

    // Detectar automáticamente el tipo de usuario según el HTML si no se especifica
    if (!tipoUsuario) {
        tipoUsuario = window.location.pathname.includes("empresa") ? "empresa" : "estudiante";
    }

    // Seleccionamos la colección según si es 'estudiante' o 'empresa'
    const coleccion = tipoUsuario === 'empresa' ? 'empresas' : 'estudiantes';

    db.collection(coleccion).doc(user.uid).set({
        uid: user.uid,
        email: user.email || "",
        nombre: user.displayName || "Sin nombre",
        foto: user.photoURL || "",
        telefono: user.phoneNumber || "",
        rol: tipoUsuario,
        ultimaconexion: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true }) // 'merge: true' evita sobrescribir campos preexistentes
    .then(() => {
        console.log(`Usuario guardado exitosamente en Firestore en la colección '${coleccion}'`);
    })
    .catch((error) => {
        console.error("Error al guardar en Firestore: ", error);
    });
}

// --- 3. MÉTODOS DE AUTENTICACIÓN ---

// A. Iniciar sesión tradicional (Correo y Contraseña)
document.addEventListener("DOMContentLoaded", () => {
    const formLogin = document.getElementById("formLogin");
    if (formLogin) {
        formLogin.addEventListener("submit", (e) => {
            e.preventDefault();
            const email = document.getElementById("username").value;
            const pass = document.getElementById("password").value;
            const tipoUsuario = window.location.pathname.includes("empresa") ? "empresa" : "estudiante";
            
            auth.signInWithEmailAndPassword(email, pass)
                .then((userCredential) => {
                    guardarUsuarioEnFirestore(userCredential.user, tipoUsuario);
                    alert("¡Inicio de sesión exitoso!");
                    window.location.href = "index.html";
                })
                .catch((error) => {
                    // Si el usuario no existe en Auth, intentamos registrarlo
                    if (error.code === "auth/user-not-found") {
                        alert("Usuario no encontrado. Registrando nueva cuenta...");
                        return auth.createUserWithEmailAndPassword(email, pass)
                            .then((nuevoUser) => {
                                guardarUsuarioEnFirestore(nuevoUser.user, tipoUsuario);
                                alert("¡Registro exitoso!");
                                window.location.href = "index.html";
                            });
                    } else {
                        alert("Error al iniciar sesión: " + error.message);
                    }
                });
        });
    }
});

// B. Iniciar sesión / Registro con Google
function iniciarSesionConGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    const tipoUsuario = window.location.pathname.includes("empresa") ? "empresa" : "estudiante";

    auth.signInWithPopup(provider)
        .then((result) => {
            guardarUsuarioEnFirestore(result.user, tipoUsuario);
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

    // Inicializar reCAPTCHA invisible si aún no existe
    if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', {
            'size': 'invisible'
        });
    }

    const appVerifier = window.recaptchaVerifier;
    const tipoUsuario = window.location.pathname.includes("empresa") ? "empresa" : "estudiante";

    auth.signInWithPhoneNumber(numeroTelefono, appVerifier)
        .then((confirmationResult) => {
            // El SMS se envió correctamente. Solicita el código de 6 dígitos al usuario.
            const codigo = prompt("Ingresa el código de 6 dígitos enviado a tu teléfono:");
            
            if (codigo) {
                return confirmationResult.confirm(codigo);
            }
        })
        .then((result) => {
            if (result && result.user) {
                guardarUsuarioEnFirestore(result.user, tipoUsuario);
                alert(`¡Bienvenido/a ${result.user.phoneNumber}!`);
                window.location.href = "index.html";
            }
        })
        .catch((error) => {
            alert("Error con el Teléfono: " + error.message);
            // Reiniciar reCAPTCHA en caso de error
            if (window.recaptchaVerifier) {
                window.recaptchaVerifier.render().then(widgetId => recaptchaVerifier.reset(widgetId));
            }
        });
}

// --- 4. ESCUCHAR CAMBIOS DE SESIÓN ---
auth.onAuthStateChanged((user) => {
    if (user) {
        console.log("Usuario activo en el sistema:", user.email || user.phoneNumber);
    } else {
        console.log("Sin sesión activa.");
    }
});