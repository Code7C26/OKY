(() => {
    const storageKey = 'dromos-theme';
    document.documentElement.classList.toggle('theme-dark', localStorage.getItem(storageKey) === 'dark');
})();
