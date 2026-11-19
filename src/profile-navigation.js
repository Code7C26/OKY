(() => {
    const publicProfileTypes = new Set(['empresa', 'pasante', 'profesor', 'estudiante']);

    async function findCompanyId(companyId, companyName) {
        if (companyId) return String(companyId);
        if (!companyName) return '';

        const companies = firebase.firestore().collection('empresas');
        let matches = await companies.where('nombre', '==', companyName).limit(1).get();
        if (!matches.empty) return matches.docs[0].id;

        matches = await companies.where('company', '==', companyName).limit(1).get();
        return matches.empty ? '' : matches.docs[0].id;
    }

    document.addEventListener('click', async event => {
        const trigger = event.target instanceof Element
            ? event.target.closest('.company-profile-trigger, .profile-link[data-profile-type]')
            : null;
        if (!trigger) return;

        const profileType = trigger.dataset.profileType || 'empresa';
        if (!publicProfileTypes.has(profileType)) return;

        event.preventDefault();
        event.stopPropagation();

        const internshipCard = trigger.closest('.product-card');
        const companyName = trigger.dataset.companyName ||
            internshipCard?.querySelector('.company-name')?.textContent?.trim() || '';

        try {
            const profileId = profileType === 'empresa'
                ? await findCompanyId(trigger.dataset.companyId || trigger.dataset.profileId, companyName)
                : String(trigger.dataset.profileId || '');
            if (!profileId) {
                console.error(`No se encontró el identificador del perfil ${profileType}.`);
                return;
            }

            const profileUrl = new URL('Mi_perfil.html', window.location.href);
            profileUrl.searchParams.set('tipo', profileType);
            profileUrl.searchParams.set('uid', profileId);
            window.location.assign(profileUrl.toString());
        } catch (error) {
            console.error('No se pudo abrir el perfil solicitado:', error);
        }
    }, true);
})();
