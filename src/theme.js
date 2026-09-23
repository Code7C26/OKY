(() => {
    const storageKey = 'dromos-theme';
    const setTheme = isDark => {
        document.documentElement.classList.toggle('theme-dark', isDark);
        const button = document.getElementById('siteThemeToggle');
        if (button) {
            button.textContent = isDark ? '☀ Modo claro' : '◐ Modo oscuro';
            button.setAttribute('aria-label', isDark ? 'Activar modo claro' : 'Activar modo oscuro');
        }
    };

    const button = document.createElement('button');
    button.id = 'siteThemeToggle';
    button.className = 'site-theme-toggle';
    button.type = 'button';
    button.addEventListener('click', () => {
        const isDark = !document.documentElement.classList.contains('theme-dark');
        localStorage.setItem(storageKey, isDark ? 'dark' : 'light');
        setTheme(isDark);
    });
    document.body.appendChild(button);
    setTheme(localStorage.getItem(storageKey) === 'dark');
})();
