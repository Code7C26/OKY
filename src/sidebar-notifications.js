(() => {
    const button = document.getElementById('notificationMenuItem');
    const panel = document.getElementById('notificationPopover');
    const list = document.getElementById('notificationItems');
    const badge = document.getElementById('notificationCount');
    const closeButton = document.getElementById('closeNotificationPopover');
    if (!button || !panel || !list || !badge || !closeButton || !window.firebase?.auth || !window.firebase?.firestore) return;

    let currentUser = null;
    let currentRole = '';
    let notifications = [];
    let proposals = [];
    let unsubscribeNotifications = null;
    let unsubscribeProposals = null;
    let authGeneration = 0;
    let teacherProfile = null;

    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);

    function formatDate(value) {
        const date = value && typeof value.toDate === 'function' ? value.toDate() : null;
        return date && !Number.isNaN(date.getTime())
            ? date.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
            : '';
    }

    function setOpen(isOpen) {
        panel.hidden = !isOpen;
        button.setAttribute('aria-expanded', String(isOpen));
    }

    function render() {
        const unreadCount = notifications.filter(({ data }) => data.leida !== true).length + proposals.length;
        badge.hidden = unreadCount === 0;
        badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);

        const entries = notifications.map(({ id, data }) => ({
            id,
            data,
            sortDate: data.fecha?.toDate?.().getTime?.() || 0,
            html: data.tipo === 'alumno_vinculado' ? `
                <button class="notification-entry notification-student-link${data.leida === true ? '' : ' unread'}" type="button" data-notification-id="${escapeHtml(id)}">
                    ${data.alumnoFotoUrl
                        ? `<img class="notification-avatar" src="${escapeHtml(data.alumnoFotoUrl)}" alt="Foto de ${escapeHtml(data.alumnoNombre || 'alumno')}">`
                        : `<span class="notification-avatar notification-avatar-fallback" aria-hidden="true">${escapeHtml((data.alumnoNombre || 'A').charAt(0).toUpperCase())}</span>`}
                    <span class="notification-copy">
                        <p>${escapeHtml(data.mensaje || `${data.alumnoNombre || 'Un alumno'} se ha vinculado a tu cuenta`)}</p>
                        ${formatDate(data.fecha) ? `<time>${escapeHtml(formatDate(data.fecha))}</time>` : ''}
                    </span>
                </button>
            ` : `
                <button class="notification-entry${data.leida === true ? '' : ' unread'}" type="button" data-notification-id="${escapeHtml(id)}">
                    <p>${escapeHtml(data.mensaje || 'Tenés una actualización nueva.')}</p>
                    ${formatDate(data.fecha) ? `<time>${escapeHtml(formatDate(data.fecha))}</time>` : ''}
                </button>
            `
        }));

        const proposalEntries = proposals.map(({ id, data }) => ({
            id,
            data,
            sortDate: data.fecha?.toDate?.().getTime?.() || 0,
            html: `
                <article class="notification-entry notification-proposal unread">
                    <p><strong>Propuesta para ${escapeHtml(data.pasantiaTitulo || 'tu pasantía')}</strong></p>
                    <p>${escapeHtml(data.empresa || 'La empresa')} propone iniciar el ${escapeHtml(data.fechaInicioAcordada || data.fechaInicio || 'fecha a convenir')} y finalizar el ${escapeHtml(data.fechaFin || 'fecha a convenir')}.</p>
                    <button type="button" data-confirm-proposal="${escapeHtml(id)}">Confirmar pasantía</button>
                    <p class="notification-proposal-feedback" role="status"></p>
                </article>
            `
        }));

        const combined = [...entries, ...proposalEntries].sort((left, right) => right.sortDate - left.sortDate);
        list.innerHTML = combined.length
            ? combined.map(entry => entry.html).join('')
            : '<p class="notification-empty">No tenés notificaciones nuevas.</p>';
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

    function stopListeners() {
        if (unsubscribeNotifications) unsubscribeNotifications();
        if (unsubscribeProposals) unsubscribeProposals();
        unsubscribeNotifications = null;
        unsubscribeProposals = null;
    }

    async function mergeExistingStudentLinks(user, generation) {
        if (currentRole !== 'profesor' || !teacherProfile) return;
        const teacherUid = user.uid;
        const teacherId = String(teacherProfile.codigo || teacherProfile.idProfesor || teacherProfile.id || '').trim().toUpperCase();
        try {
            const snapshot = await firebase.firestore().collection('pasantes').get();
            if (generation !== authGeneration) return;
            const virtualNotifications = snapshot.docs
                .map(document => ({ id: document.id, data: document.data() }))
                .filter(({ data }) => String(data.profesorUid || '') === teacherUid || (teacherId && String(data.profesorId || '').trim().toUpperCase() === teacherId))
                .map(({ id, data }) => {
                    const studentName = data.nombre || data.username || 'Un alumno';
                    const linkDate = data.fechaVinculacion || data.fechaRegistro || null;
                    return {
                        id: `vinculo_${id}`,
                        data: {
                            tipo: 'alumno_vinculado',
                            alumnoId: id,
                            alumnoNombre: studentName,
                            alumnoFotoUrl: data.fotoPerfilUrl || data.fotoPerfil || data.foto || data.photoURL || '',
                            profesorId: teacherUid,
                            profesorUid: teacherUid,
                            mensaje: `${studentName} se ha vinculado a tu cuenta`,
                            fecha: linkDate,
                            leida: false
                        }
                    };
                });

            const realStudentIds = new Set(notifications
                .filter(({ data }) => data.tipo === 'alumno_vinculado')
                .map(({ data }) => data.alumnoId));
            notifications = [
                ...notifications,
                ...virtualNotifications.filter(({ data }) => !realStudentIds.has(data.alumnoId))
            ];
            render();
        } catch (error) {
            console.error('No se pudieron recuperar los vínculos existentes:', error);
        }
    }

    function listenForNotifications(user, generation) {
        const collection = currentRole === 'empresa' ? 'empresas' : (currentRole === 'profesor' ? 'profesores' : 'pasantes');
        list.innerHTML = '<p class="notification-loading">Cargando notificaciones...</p>';
        unsubscribeNotifications = firebase.firestore().collection(collection).doc(user.uid)
            .collection('notificaciones').onSnapshot(snapshot => {
                if (generation !== authGeneration) return;
                notifications = snapshot.docs
                    .map(document => ({ id: document.id, data: document.data() }))
                    .filter(({ data }) => data.tipo !== 'propuesta_pasantia')
                    .sort((left, right) => (right.data.fecha?.toDate?.().getTime?.() || 0) - (left.data.fecha?.toDate?.().getTime?.() || 0));
                if (currentRole === 'profesor') mergeExistingStudentLinks(user, generation);
                else render();
            }, error => {
                if (generation !== authGeneration) return;
                console.error('No se pudieron cargar las notificaciones:', error);
                list.innerHTML = '<p class="notification-empty">No se pudieron cargar las notificaciones.</p>';
                badge.hidden = true;
            });

        if (currentRole === 'pasante') {
            unsubscribeProposals = firebase.firestore().collection('solicitudes')
                .where('pasanteId', '==', user.uid)
                .onSnapshot(snapshot => {
                    if (generation !== authGeneration) return;
                    proposals = snapshot.docs
                        .filter(document => document.data().estado === 'propuesta')
                        .map(document => ({ id: document.id, data: document.data() }));
                    render();
                }, error => {
                    if (generation !== authGeneration) return;
                    console.error('No se pudieron cargar las propuestas de pasantía:', error);
                });
        }
    }

    async function confirmProposal(id, proposalCard) {
        const submitButton = proposalCard.querySelector('[data-confirm-proposal]');
        const feedback = proposalCard.querySelector('.notification-proposal-feedback');
        submitButton.disabled = true;
        feedback.textContent = 'Confirmando propuesta...';
        feedback.className = 'notification-proposal-feedback';

        const database = firebase.firestore();
        const applicationRef = database.collection('solicitudes').doc(id);
        const confirmationRef = database.collection('pasantes').doc(currentUser.uid)
            .collection('notificaciones').doc();
        try {
            await database.runTransaction(async transaction => {
                const application = await transaction.get(applicationRef);
                const data = application.data() || {};
                const today = new Date();
                const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                if (!application.exists || data.pasanteId !== currentUser.uid || data.estado !== 'propuesta' ||
                    !['nuevo', 'aceptada'].includes(data.estadoPrePropuesta) ||
                    !data.fechaFin || data.fechaFin < todayValue) {
                    throw new Error('Esta propuesta ya no está disponible para confirmar.');
                }
                transaction.update(applicationRef, {
                    estado: 'aceptada',
                    estadoPrePropuesta: firebase.firestore.FieldValue.delete(),
                    fechaConfirmacion: firebase.firestore.FieldValue.serverTimestamp()
                });
                transaction.set(confirmationRef, {
                    tipo: 'pasantia_confirmada',
                    solicitudId: applicationRef.id,
                    empresaId: data.empresaId,
                    pasanteId: currentUser.uid,
                    mensaje: `Pasantía confirmada: ${data.pasantiaTitulo || 'propuesta por la empresa'}. La empresa recibió tu confirmación.`,
                    fechaInicio: data.fechaInicioAcordada || data.fechaInicio,
                    fechaFin: data.fechaFin,
                    leida: false,
                    fecha: firebase.firestore.FieldValue.serverTimestamp()
                });
                const companyNotificationRef = database.collection('empresas').doc(data.empresaId)
                    .collection('notificaciones').doc();
                transaction.set(companyNotificationRef, {
                    tipo: 'pasantia_confirmada',
                    solicitudId: applicationRef.id,
                    empresaId: data.empresaId,
                    pasanteId: currentUser.uid,
                    pasantiaTitulo: data.pasantiaTitulo || 'Pasantía',
                    mensaje: `El pasante ${data.pasanteNombre || 'postulante'} confirmó el inicio de la pasantía "${data.pasantiaTitulo || 'Pasantía'}".`,
                    fecha: firebase.firestore.FieldValue.serverTimestamp(),
                    leida: false
                });
            });
            feedback.textContent = 'Propuesta confirmada.';
            feedback.classList.add('success');
        } catch (error) {
            console.error('No se pudo confirmar la propuesta:', error);
            feedback.textContent = error.message || 'No se pudo confirmar la propuesta.';
            feedback.classList.add('error');
            submitButton.disabled = false;
        }
    }

    button.addEventListener('click', () => setOpen(panel.hidden));
    closeButton.addEventListener('click', () => setOpen(false));
    list.addEventListener('click', async event => {
        const proposalButton = event.target.closest('[data-confirm-proposal]');
        if (proposalButton) {
            await confirmProposal(proposalButton.dataset.confirmProposal, proposalButton.closest('.notification-proposal'));
            return;
        }

        const notificationButton = event.target.closest('[data-notification-id]');
        if (!notificationButton || !currentUser || !currentRole) return;
        const notification = notifications.find(item => item.id === notificationButton.dataset.notificationId);
        if (!notification || notification.data.leida === true) return;
        if (notification.id.startsWith('vinculo_')) return;
        const collection = currentRole === 'empresa' ? 'empresas' : (currentRole === 'profesor' ? 'profesores' : 'pasantes');
        try {
            await firebase.firestore().collection(collection).doc(currentUser.uid)
                .collection('notificaciones').doc(notification.id).update({ leida: true });
        } catch (error) {
            console.error('No se pudo marcar la notificación como leída:', error);
        }
    });

    document.addEventListener('click', event => {
        if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !panel.hidden) setOpen(false);
    });

    firebase.auth().onAuthStateChanged(async user => {
        const generation = ++authGeneration;
        stopListeners();
        currentUser = user;
        currentRole = '';
        teacherProfile = null;
        notifications = [];
        proposals = [];
        badge.hidden = true;
        setOpen(false);

        if (!user) {
            list.innerHTML = '<p class="notification-empty">Iniciá sesión para ver tus notificaciones.</p>';
            return;
        }

        list.innerHTML = '<p class="notification-loading">Cargando notificaciones...</p>';
        try {
            await loadProfile(user, generation);
            if (generation !== authGeneration) return;
            if (!currentRole) {
                list.innerHTML = '<p class="notification-empty">Tu cuenta todavía no puede recibir notificaciones.</p>';
                return;
            }
            listenForNotifications(user, generation);
        } catch (error) {
            if (generation !== authGeneration) return;
            console.error('No se pudo cargar el perfil de notificaciones:', error);
            list.innerHTML = '<p class="notification-empty">No se pudo cargar tu perfil de notificaciones.</p>';
        }
    });
})();
