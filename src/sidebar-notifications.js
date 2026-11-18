window.DromosNotificationProfiles = (() => {
    const profileCache = new Map();

    function relatedProfile(data, recipientCollection) {
        const studentId = String(data.alumnoId || data.pasanteId || data.studentId || '').trim();
        const companyId = String(data.empresaId || data.companyId || data.companyUid || '').trim();
        const teacherId = String(data.profesorUid || data.teacherId || '').trim();
        const isStudentRecipient = recipientCollection === 'pasantes';
        const reference = isStudentRecipient && companyId
            ? { collection: 'empresas', id: companyId }
            : studentId
                ? { collection: 'pasantes', id: studentId }
                : companyId ? { collection: 'empresas', id: companyId }
                    : teacherId ? { collection: 'profesores', id: teacherId } : null;
        const photo = isStudentRecipient
            ? data.empresaFotoUrl || data.fotoEmpresaUrl || data.logoEmpresaUrl
            : data.alumnoFotoUrl || data.pasanteFotoUrl || data.fotoAlumnoUrl || data.studentPhotoUrl ||
                data.profesorFotoUrl || data.teacherPhotoUrl;
        const name = isStudentRecipient && companyId
            ? data.empresa || data.empresaNombre || data.companyName || 'Empresa'
            : studentId
                ? data.alumnoNombre || data.pasanteNombre || data.studentName || 'Estudiante'
                : companyId
                    ? data.empresa || data.empresaNombre || data.companyName || 'Empresa'
                    : data.colegioNombre || data.profesorNombre || 'Profesor/a';
        return { reference, photo: String(photo || '').trim(), name: String(name).trim() };
    }

    function loadProfile(reference) {
        const key = `${reference.collection}/${reference.id}`;
        if (!profileCache.has(key)) {
            const request = firebase.firestore().collection(reference.collection).doc(reference.id).get()
                .then(snapshot => {
                    if (!snapshot.exists) return {};
                    const profile = snapshot.data() || {};
                    return {
                        photo: String(profile.fotoPerfilUrl || profile.fotoPerfil || profile.foto ||
                            profile.logo || profile.logoUrl || profile.image || '').trim(),
                        name: String(profile.nombre || profile.username || profile.razonSocial ||
                            profile.empresa || profile.name || '').trim()
                    };
                })
                .catch(error => {
                    console.error(`No se pudo cargar el perfil relacionado (${key}):`, error);
                    return {};
                });
            profileCache.set(key, request);
        }
        return profileCache.get(key);
    }

    async function resolve(items, recipientCollection) {
        return Promise.all(items.map(async ({ data }) => {
            const related = relatedProfile(data || {}, recipientCollection);
            if (related.photo || !related.reference) return related;
            const profile = await loadProfile(related.reference);
            return { photo: profile.photo || '', name: profile.name || related.name };
        }));
    }

    function createAvatar(photo, name) {
        const initials = String(name || 'Usuario').trim().split(/\s+/).slice(0, 2)
            .map(part => part.charAt(0)).join('').toLocaleUpperCase('es');
        const fallback = () => {
            const avatar = document.createElement('span');
            avatar.className = 'notification-avatar-fallback';
            avatar.setAttribute('aria-hidden', 'true');
            avatar.textContent = initials || 'U';
            return avatar;
        };
        if (!photo) return fallback();
        const image = document.createElement('img');
        image.className = 'notification-avatar';
        image.alt = `Foto de perfil de ${name || 'usuario'}`;
        image.loading = 'lazy';
        image.src = photo;
        image.addEventListener('error', () => image.replaceWith(fallback()), { once: true });
        return image;
    }

    return { resolve, createAvatar };
})();

(() => {
    const button = document.getElementById('notificationMenuItem');
    const badge = document.getElementById('notificationCount');
    const popover = document.getElementById('notificationPopover');
    const popoverCloseButton = document.getElementById('closeNotificationPopover');
    const notificationItems = document.getElementById('notificationItems');
    const notificationFooter = document.getElementById('notificationFooter');
    if (!button || !badge || !window.firebase?.auth || !window.firebase?.firestore) return;

    const accountRoles = ['pasante', 'empresa', 'profesor'];

    function readCachedAccount() {
        const serializedAccount = sessionStorage.getItem('usuario');
        if (!serializedAccount) return null;
        try {
            const account = JSON.parse(serializedAccount);
            return account && typeof account === 'object' ? account : null;
        } catch (error) {
            console.warn('No se pudo leer el tipo de cuenta guardado:', error);
            return null;
        }
    }

    function getCachedRole(user) {
        const account = readCachedAccount();
        if (!account || (user && account.uid !== user.uid) || !accountRoles.includes(account.tipo)) return '';
        return account.tipo;
    }

    function cacheResolvedRole(user) {
        const account = readCachedAccount();
        const matchingAccount = account && account.uid === user.uid ? account : {};
        try {
            sessionStorage.setItem('usuario', JSON.stringify({
                ...matchingAccount,
                uid: user.uid,
                tipo: currentRole
            }));
        } catch (error) {
            console.warn('No se pudo guardar el tipo de cuenta:', error);
        }
    }

    let currentUser = null;
    let currentRole = '';
    let unsubscribeNotifications = null;
    let unsubscribeProposals = null;
    let authGeneration = 0;
    let teacherProfile = null;
    let lastKnownNotificationIds = new Set();
    let isInitialLoad = true;

    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);

    function setPopoverOpen(isOpen) {
        if (!popover) return;
        popover.hidden = !isOpen;
        button.setAttribute('aria-expanded', String(isOpen));
    }

    button.addEventListener('click', event => {
        event.preventDefault();
        setPopoverOpen(popover?.hidden ?? false);
    });
    popoverCloseButton?.addEventListener('click', () => setPopoverOpen(false));
    document.addEventListener('click', event => {
        if (!popover || popover.hidden || popover.contains(event.target) || button.contains(event.target)) return;
        setPopoverOpen(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !popover || popover.hidden) return;
        setPopoverOpen(false);
        button.focus();
    });

    function notificationTimestamp(value) {
        if (value && typeof value.toMillis === 'function') return value.toMillis();
        if (value && typeof value.toDate === 'function') return value.toDate().getTime();
        if (value && value.seconds) return value.seconds * 1000;
        const parsed = Date.parse(String(value ?? ''));
        return Number.isNaN(parsed) ? 0 : parsed;
    }

    let popoverRenderVersion = 0;
    async function renderNotificationPopover(notificationsList, proposalsList) {
        if (!notificationItems) return;
        const renderVersion = ++popoverRenderVersion;
        const entries = [
            ...notificationsList.map(item => ({ ...item, isProposal: false })),
            ...proposalsList.map(item => ({ ...item, isProposal: true }))
        ].sort((a, b) => notificationTimestamp(b.data.fecha || b.data.createdAt || b.data.timestamp) -
            notificationTimestamp(a.data.fecha || a.data.createdAt || a.data.timestamp));

        if (!entries.length) {
            const emptyMessage = document.createElement('p');
            emptyMessage.className = 'notification-empty';
            emptyMessage.textContent = 'No tenés ninguna notificación registrada.';
            notificationItems.replaceChildren(emptyMessage);
            if (notificationFooter) notificationFooter.hidden = true;
            return;
        }

        const visibleEntries = entries.slice(0, 5);
        const recipientCollection = currentRole === 'profesor' ? 'profesores'
            : currentRole === 'empresa' ? 'empresas' : 'pasantes';
        const avatars = await window.DromosNotificationProfiles.resolve(visibleEntries, recipientCollection);
        if (renderVersion !== popoverRenderVersion) return;

        notificationItems.replaceChildren(...visibleEntries.map(({ data, isProposal }, index) => {
            const entry = document.createElement('article');
            entry.className = `notification-entry notification-student-link${isProposal || data.leida !== true ? ' unread' : ''}`;
            const copy = document.createElement('div');
            copy.className = 'notification-copy';
            const message = document.createElement('p');
            message.textContent = isProposal
                ? data.mensaje || `La empresa ${data.empresa || 'a la que te postulaste'} te envió una propuesta para ${data.pasantiaTitulo || 'la pasantía'}.`
                : data.mensaje || 'Actualización en Dromos';
            copy.appendChild(message);

            const dateValue = data.fecha || data.createdAt || data.timestamp;
            const date = dateValue && typeof dateValue.toDate === 'function'
                ? dateValue.toDate()
                : dateValue ? new Date(dateValue.seconds ? dateValue.seconds * 1000 : dateValue) : null;
            if (date && !Number.isNaN(date.getTime())) {
                const time = document.createElement('time');
                time.dateTime = date.toISOString();
                time.textContent = date.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
                copy.appendChild(time);
            }

            if (currentRole === 'profesor' && data.tipo === 'convenio_pendiente' && data.convenioId) {
                const action = document.createElement('a');
                action.href = `convenio.html?id=${encodeURIComponent(String(data.convenioId))}`;
                action.textContent = 'Completar anexo';
                copy.appendChild(action);
            }
            entry.append(window.DromosNotificationProfiles.createAvatar(avatars[index].photo, avatars[index].name), copy);
            return entry;
        }));
        if (notificationFooter) notificationFooter.hidden = false;
    }

    // Función para mostrar la notificación flotante (toast) temporal en la pantalla
    function showToastNotification(notificationData, notificationId) {
        // Remover si ya existe una toast activa
        const existingToast = document.getElementById('dromosNotificationToast');
        if (existingToast) existingToast.remove();

        const toast = document.createElement('div');
        toast.id = 'dromosNotificationToast';
        toast.style.cssText = `
            position: fixed;
            bottom: 24px;
            right: 24px;
            background: var(--card, #ffffff);
            color: var(--ink, #17324d);
            border: 1px solid var(--line, #dce7e6);
            border-left: 4px solid var(--teal, #258f91);
            box-shadow: 0 10px 30px rgba(12, 24, 54, 0.18);
            padding: 14px 18px;
            border-radius: 12px;
            z-index: 99999;
            display: flex;
            align-items: center;
            gap: 12px;
            max-width: 340px;
            cursor: pointer;
            font-family: Arial, sans-serif;
            animation: fadeInToast 0.3s ease;
        `;

        const messageText = notificationData.mensaje || 'Tenés una nueva actualización.';
        
        toast.innerHTML = `
            <span style="width: 10px; height: 10px; background: #ff5c8a; border-radius: 50%; flex: 0 0 10px;" aria-hidden="true"></span>
            <div style="flex: 1; min-width: 0;">
                <p style="margin: 0; font-size: 13px; line-height: 1.4; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(messageText)}</p>
            </div>
        `;

        // Al hacer clic en la toast, marca como leída (si corresponde) y lleva a notificaciones.html
        toast.addEventListener('click', async () => {
            if (currentUser && currentRole && notificationId && !notificationId.startsWith('vinculo_')) {
                try {
                    const collection = currentRole === 'empresa' ? 'empresas' : (currentRole === 'profesor' ? 'profesores' : 'pasantes');
                    await firebase.firestore().collection(collection).doc(currentUser.uid)
                        .collection('notificaciones').doc(notificationId).update({ leida: true });
                } catch (e) {
                    console.error('Error al marcar como leída:', e);
                }
            }
            window.location.href = 'notificaciones.html';
        });

        document.body.appendChild(toast);

        // Desaparecer después de 3 segundos
        setTimeout(() => {
            if (toast && toast.parentNode) {
                toast.style.transition = 'opacity 0.3s ease';
                toast.style.opacity = '0';
                setTimeout(() => toast.remove(), 300);
            }
        }, 3000);
    }

    function updateBadgeAndCheckNew(notificationsList, proposalsList) {
        const unreadCount = notificationsList.filter(({ data }) => data.leida !== true).length + proposalsList.length;
        badge.hidden = unreadCount === 0;
        badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
        renderNotificationPopover(notificationsList, proposalsList)
            .catch(error => console.error('No se pudieron mostrar las notificaciones:', error));

        const allCurrentItems = [...notificationsList, ...proposalsList];
        
        if (isInitialLoad) {
            allCurrentItems.forEach(item => lastKnownNotificationIds.add(item.id));
            isInitialLoad = false;
            return;
        }

        // Detectar si hay alguna notificación nueva que no teníamos registrada
        allCurrentItems.forEach(item => {
            if (!lastKnownNotificationIds.has(item.id)) {
                lastKnownNotificationIds.add(item.id);
                // Mostrar la notificación flotante con esta nueva llegada
                showToastNotification(item.data, item.id);
            }
        });
    }

    async function loadProfile(user, generation) {
        const database = firebase.firestore();
        const pasante = await database.collection('pasantes').doc(user.uid).get();
        if (generation !== authGeneration) return;
        if (pasante.exists) {
            currentRole = 'pasante';
            return;
        }
        const empresa = await database.collection('empresas').doc(user.uid).get();
        if (generation !== authGeneration) return;
        if (empresa.exists) {
            currentRole = 'empresa';
            return;
        }
        const profesor = await database.collection('profesores').doc(user.uid).get();
        if (generation !== authGeneration) return;
        if (profesor.exists) {
            currentRole = 'profesor';
            teacherProfile = profesor.data() || {};
        } else {
            teacherProfile = null;
            currentRole = '';
        }
    }

    function syncWorkManagementLink() {
        const sidebar = document.querySelector('.global-sidebar');
        if (!sidebar) return;
        let link = document.getElementById('workManagementMenuItem');
        const shouldShow = currentRole === 'profesor' || currentRole === 'empresa';
        if (!shouldShow) {
            link?.remove();
            return;
        }
        if (!link) {
            link = document.createElement('a');
            link.id = 'workManagementMenuItem';
            link.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="14" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2"></path></svg>';
            const savedLink = sidebar.querySelector('a[href="guardados.html"]');
            if (savedLink) sidebar.insertBefore(link, savedLink);
            else sidebar.appendChild(link);
        }
        const isTeacherRoute = currentRole === 'profesor'
            && new URLSearchParams(window.location.search).get('seccion') === 'pasantias';
        const isCompanyRoute = currentRole === 'empresa'
            && new URLSearchParams(window.location.search).get('seccion') === 'gestion';
        const isProfilePage = window.location.pathname.endsWith('/Mi_perfil.html');
        const isCurrentRoute = isProfilePage && (isTeacherRoute || isCompanyRoute);
        const label = currentRole === 'profesor' ? 'Mis pasantías' : 'Convenios';
        link.href = currentRole === 'profesor'
            ? 'Mi_perfil.html?seccion=pasantias'
            : 'Mi_perfil.html?seccion=gestion';
        link.setAttribute('aria-label', label);
        link.title = label;
        if (isCurrentRoute) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');

        const savedLink = sidebar.querySelector('[data-saved-menu-item], a[id="savedMenuItem"], a[href="guardados.html"]');
        if (savedLink) {
            savedLink.dataset.savedMenuItem = 'true';
            const isCompanyInternshipsRoute = currentRole === 'empresa'
                && new URLSearchParams(window.location.search).get('seccion') === 'pasantias-empresa';
            const isCompany = currentRole === 'empresa';
            savedLink.href = isCompany ? 'Mi_perfil.html?seccion=pasantias-empresa' : 'guardados.html';
            savedLink.setAttribute('aria-label', isCompany ? 'Mis pasantías' : 'Pasantías guardadas');
            savedLink.title = isCompany ? 'Mis pasantías' : 'Pasantías guardadas';
            if (isProfilePage && isCompanyInternshipsRoute) savedLink.setAttribute('aria-current', 'page');
            else if (!isCompany && window.location.pathname.endsWith('/guardados.html')) savedLink.setAttribute('aria-current', 'page');
            else savedLink.removeAttribute('aria-current');
        }
    }

    function stopListeners() {
        if (unsubscribeNotifications) unsubscribeNotifications();
        if (unsubscribeProposals) unsubscribeProposals();
        unsubscribeNotifications = null;
        unsubscribeProposals = null;
    }

    function listenForNotifications(user, generation) {
        const collection = currentRole === 'empresa' ? 'empresas' : (currentRole === 'profesor' ? 'profesores' : 'pasantes');
        
        unsubscribeNotifications = firebase.firestore().collection(collection).doc(user.uid)
            .collection('notificaciones').onSnapshot(snapshot => {
                if (generation !== authGeneration) return;
                const notifications = snapshot.docs
                    .map(document => ({ id: document.id, data: document.data() }))
                    .filter(({ data }) => data.tipo !== 'propuesta_pasantia');
                
                let proposals = window.__currentProposals || [];
                updateBadgeAndCheckNew(notifications, proposals);
            }, error => {
                if (generation !== authGeneration) return;
                console.error('Error al escuchar notificaciones:', error);
            });

        if (currentRole === 'pasante') {
            unsubscribeProposals = firebase.firestore().collection('solicitudes')
                .where('pasanteId', '==', user.uid)
                .onSnapshot(snapshot => {
                    if (generation !== authGeneration) return;
                    const proposals = snapshot.docs
                        .filter(document => document.data().estado === 'propuesta')
                        .map(document => ({ id: document.id, data: document.data() }));
                    window.__currentProposals = proposals;
                    
                    // Podemos re-evaluar con las notificaciones actuales
                    firebase.firestore().collection('pasantes').doc(user.uid)
                        .collection('notificaciones').get().then(snap => {
                            if (generation !== authGeneration) return;
                            const notifs = snap.docs.map(doc => ({ id: doc.id, data: doc.data() }));
                            updateBadgeAndCheckNew(notifs, proposals);
                        });
                }, error => {
                    if (generation !== authGeneration) return;
                    console.error('Error al escuchar propuestas:', error);
                });
        }
    }

    firebase.auth().onAuthStateChanged(async user => {
        const generation = ++authGeneration;
        stopListeners();
        currentUser = user;
        currentRole = user ? getCachedRole(user) : '';
        teacherProfile = null;
        syncWorkManagementLink();
        lastKnownNotificationIds.clear();
        isInitialLoad = true;
        window.__currentProposals = [];
        badge.hidden = true;

        if (!user) return;

        try {
            await loadProfile(user, generation);
            if (generation !== authGeneration) return;
            cacheResolvedRole(user);
            syncWorkManagementLink();
            if (!currentRole) return;
            listenForNotifications(user, generation);
        } catch (error) {
            if (generation !== authGeneration) return;
            console.error('Error al cargar perfil:', error);
        }
    });
})();