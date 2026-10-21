(() => {
    const storageKey = 'dromos-theme';
    const root = document.documentElement;
    const sidebar = document.querySelector('.global-sidebar');
    const themeButton = document.createElement('button');
    const logoutButton = document.createElement('button');
    const footer = document.createElement('div');
    const feedback = document.createElement('span');

    function applyTheme(isDark) {
        root.classList.toggle('theme-dark', isDark);
        root.dataset.theme = isDark ? 'dark' : 'light';
        localStorage.setItem(storageKey, isDark ? 'dark' : 'light');
        if (!themeButton.isConnected) return;
        themeButton.setAttribute('aria-label', isDark ? 'Activar modo claro' : 'Activar modo oscuro');
        themeButton.title = isDark ? 'Activar modo claro' : 'Activar modo oscuro';
        themeButton.innerHTML = isDark
            ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"></path></svg>';
    }

    const initialDark = localStorage.getItem(storageKey) === 'dark';
    root.classList.toggle('theme-dark', initialDark);
    root.dataset.theme = initialDark ? 'dark' : 'light';

    if (!sidebar) return;

    footer.className = 'sidebar-footer';
    feedback.className = 'sidebar-feedback';
    feedback.setAttribute('role', 'status');
    feedback.hidden = true;

    themeButton.className = 'sidebar-action sidebar-theme-toggle';
    themeButton.type = 'button';
    logoutButton.className = 'sidebar-action sidebar-logout';
    logoutButton.type = 'button';
    logoutButton.hidden = true;
    logoutButton.setAttribute('aria-label', 'Cerrar sesión');
    logoutButton.title = 'Cerrar sesión';
    logoutButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5"></path><path d="M15 12H3"></path><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"></path></svg>';
    footer.append(themeButton, logoutButton, feedback);
    sidebar.appendChild(footer);

    applyTheme(initialDark);
    themeButton.addEventListener('click', () => {
        applyTheme(!root.classList.contains('theme-dark'));
    });

    logoutButton.addEventListener('click', async () => {
        if (!window.firebase?.auth) {
            console.error('No se puede cerrar sesión: Firebase Auth no está disponible.');
            feedback.textContent = 'No se pudo cerrar sesión.';
            feedback.hidden = false;
            return;
        }
        logoutButton.disabled = true;
        feedback.hidden = true;
        try {
            await firebase.auth().signOut();
            window.location.href = 'iniciosesion.html';
        } catch (error) {
            console.error('Error cerrando sesión:', error);
            feedback.textContent = 'No se pudo cerrar sesión. Intentá de nuevo.';
            feedback.hidden = false;
            logoutButton.disabled = false;
        }
    });

    if (window.firebase?.auth) {
        firebase.auth().onAuthStateChanged(user => {
            logoutButton.hidden = !user;
        });
    } else {
        logoutButton.hidden = true;
    }
})();
