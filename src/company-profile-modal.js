(() => {
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);

    const normalizeImageUrl = value => {
        const url = String(value || '').trim();
        if (!url || /["'<>\\]/.test(url)) return '';
        return /^(https?:\/\/|\/|\.\/|\.\.\/|[\w-]+\/)/i.test(url) ? url : '';
    };

    const getLocation = value => {
        if (value && typeof value === 'object') {
            const lat = value.latitude ?? value.lat;
            const lon = value.longitude ?? value.lng ?? value.long;
            return lat !== undefined && lon !== undefined ? `${lat}, ${lon}` : 'Ubicación no disponible';
        }
        return String(value || 'Ubicación no disponible');
    };

    const closeModal = overlay => {
        overlay.remove();
        document.body.classList.remove('company-profile-open');
    };

    window.openCompanyProfileModal = async (companyId, companyName) => {
        document.querySelector('.company-profile-overlay')?.remove();
        const overlay = document.createElement('div');
        overlay.className = 'company-profile-overlay';
        overlay.innerHTML = `
            <section class="company-profile-dialog" role="dialog" aria-modal="true" aria-labelledby="companyProfileTitle">
                <button class="company-profile-close" type="button" aria-label="Cerrar información">&times;</button>
                <div class="company-profile-media"><img src="IMG/textura_papel.jpg" alt=""></div>
                <div class="company-profile-content"><p class="company-profile-status">Cargando información de la empresa...</p></div>
            </section>
        `;
        document.body.appendChild(overlay);
        document.body.classList.add('company-profile-open');

        const closeButton = overlay.querySelector('.company-profile-close');
        const handleKeydown = event => {
            if (event.key === 'Escape' && overlay.isConnected) closeModal(overlay);
        };
        closeButton.addEventListener('click', () => closeModal(overlay));
        overlay.addEventListener('click', event => {
            if (event.target === overlay) closeModal(overlay);
        });
        document.addEventListener('keydown', handleKeydown, { once: true });
        closeButton.focus();

        try {
            const database = firebase.firestore();
            let companySnapshot = null;
            if (companyId) {
                companySnapshot = await database.collection('empresas').doc(String(companyId)).get();
            }
            if ((!companySnapshot || !companySnapshot.exists) && companyName) {
                const match = await database.collection('empresas').where('nombre', '==', String(companyName)).limit(1).get();
                if (!match.empty) {
                    companySnapshot = match.docs[0];
                } else {
                    const companyMatch = await database.collection('empresas').where('company', '==', String(companyName)).limit(1).get();
                    companySnapshot = companyMatch.empty ? null : companyMatch.docs[0];
                }
            }
            if (!companySnapshot || !companySnapshot.exists) {
                overlay.querySelector('.company-profile-content').innerHTML = '<p class="company-profile-status">No se encontró la información de esta empresa.</p>';
                return;
            }

            const company = { id: companySnapshot.id, ...companySnapshot.data() };
            const [internshipSnapshot] = await Promise.all([
                database.collection('pasantias').get()
            ]);
            if (!overlay.isConnected) return;

            const name = company.nombre || company.company || companyName || 'Empresa';
            const normalizedName = String(name).trim().toLowerCase();
            const internships = internshipSnapshot.docs
                .map(document => ({ id: document.id, ...document.data() }))
                .filter(internship => [internship.empresaId, internship.ownerId].some(id => String(id || '') === company.id)
                    || String(internship.company || '').trim().toLowerCase() === normalizedName);
            const logo = normalizeImageUrl(company.fotoPerfilUrl || company.fotoPerfil || company.foto || company.logo || company.image)
                || 'IMG/textura_papel.jpg';
            const cover = normalizeImageUrl(company.portadaUrl || company.imagenPortada || company.bannerUrl || company.banner)
                || logo;
            const location = getLocation(company.ubicacion || company.direccion);
            const website = String(company.web || '').trim();
            const safeWebsite = /^https?:\/\//i.test(website) ? website : '';
            const internshipMarkup = internships.length
                ? internships.map(internship => {
                    const title = internship.title || internship.titulo || 'Pasantía';
                    const image = normalizeImageUrl((Array.isArray(internship.images) ? internship.images[0] : '') || internship.image)
                        || 'IMG/textura_papel.jpg';
                    return `
                        <article class="company-profile-internship">
                            <img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" onerror="this.onerror=null;this.src='IMG/textura_papel.jpg';">
                            <div>
                                <h4>${escapeHtml(title)}</h4>
                                <p><strong>Ubicación:</strong> ${escapeHtml(getLocation(internship.location))}</p>
                                <p><strong>Horario:</strong> ${escapeHtml(internship.schedule || internship.horario || 'No especificado')}</p>
                                <p>${escapeHtml(internship.description || '')}</p>
                            </div>
                        </article>
                    `;
                }).join('')
                : '<p class="company-profile-status">Esta empresa no tiene pasantías activas actualmente.</p>';

            overlay.querySelector('.company-profile-media').innerHTML = `<img src="${escapeHtml(cover)}" alt="${escapeHtml(name)}" onerror="this.onerror=null;this.src='IMG/textura_papel.jpg';">`;
            overlay.querySelector('.company-profile-content').innerHTML = `
                <header class="company-profile-heading">
                    <h2 id="companyProfileTitle">${escapeHtml(name)}</h2>
                    <p class="company-profile-sector">${escapeHtml(company.rubro || company.sector || 'Sector no especificado')}</p>
                    <p class="company-profile-location">📍 ${escapeHtml(location)}</p>
                </header>
                <div class="company-profile-info">
                    <p><strong>Email de contacto:</strong> ${escapeHtml(company.email || 'No disponible')}</p>
                    <p><strong>Teléfono:</strong> ${escapeHtml(company.telefono || 'No disponible')}</p>
                    <p><strong>Sitio Web:</strong> ${safeWebsite
                        ? `<a href="${escapeHtml(safeWebsite)}" target="_blank" rel="noopener noreferrer">${escapeHtml(website)}</a>`
                        : escapeHtml(website || 'No especificado')}</p>
                    <p><strong>Descripción:</strong> ${escapeHtml(company.descripcion || 'Sin descripción detallada.')}</p>
                </div>
                <section class="company-profile-internships">
                    <h3>Pasantías disponibles (${internships.length})</h3>
                    ${internshipMarkup}
                </section>
            `;
        } catch (error) {
            if (overlay.isConnected) {
                overlay.querySelector('.company-profile-content').innerHTML = '<p class="company-profile-status">No se pudo cargar la información de la empresa.</p>';
            }
        }
    };

    document.addEventListener('click', event => {
        const trigger = event.target.closest('.company-profile-trigger');
        if (!trigger) return;
        const internshipCard = trigger.closest('.product-card');
        if (internshipCard && !internshipCard.classList.contains('expanded')) return;
        event.preventDefault();
        event.stopPropagation();
        window.openCompanyProfileModal(trigger.dataset.companyId, trigger.dataset.companyName);
    }, true);
})();