(() => {
    const button = document.getElementById('notificationMenuItem');
    const badge = document.getElementById('notificationCount');
    if (!button || !badge || !window.firebase?.auth || !window.firebase?.firestore) return;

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

    // 1. Al tocar el logo en el menú, redireccionar directamente a notificaciones.html
    button.addEventListener('click', (event) => {
        event.preventDefault();
        window.location.href = 'notificaciones.html';
    });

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

    function syncTeacherInternshipsLink() {
        const sidebar = document.querySelector('.global-sidebar');
        if (!sidebar) return;
        let link = document.getElementById('teacherInternshipsMenuItem');
        if (currentRole !== 'profesor') {
            link?.remove();
            return;
        }
        if (!link) {
            link = document.createElement('a');
            link.id = 'teacherInternshipsMenuItem';
            link.href = 'Mi_perfil.html?seccion=pasantias';
            link.setAttribute('aria-label', 'Mis pasantías');
            link.title = 'Mis pasantías';
            link.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="14" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2"></path></svg>';
            const savedLink = sidebar.querySelector('a[href="guardados.html"]');
            if (savedLink) sidebar.insertBefore(link, savedLink);
            else sidebar.appendChild(link);
        }
        const isCurrentRoute = window.location.pathname.endsWith('/Mi_perfil.html')
            && new URLSearchParams(window.location.search).get('seccion') === 'pasantias';
        if (isCurrentRoute) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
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
        currentRole = '';
        teacherProfile = null;
        syncTeacherInternshipsLink();
        lastKnownNotificationIds.clear();
        isInitialLoad = true;
        window.__currentProposals = [];
        badge.hidden = true;

        if (!user) return;

        try {
            await loadProfile(user, generation);
            if (generation !== authGeneration) return;
            syncTeacherInternshipsLink();
            if (!currentRole) return;
            listenForNotifications(user, generation);
        } catch (error) {
            if (generation !== authGeneration) return;
            console.error('Error al cargar perfil:', error);
        }
    });
})();