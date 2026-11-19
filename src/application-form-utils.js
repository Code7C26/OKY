(function () {
    function getProfileApplicationData(profile) {
        const data = profile || {};
        const contactLinks = [...new Set([
            data.contactLinks,
            data.linktree,
            data.web,
            data.sitioWeb
        ].flatMap(value => String(value || '').split(/\r?\n/))
            .map(value => value.trim())
            .filter(Boolean))];
        const phone = String(data.telefono || '').trim();
        const email = String(data.contactEmail || '').trim();

        return {
            cvUrl: String(data.cvUrl || '').trim(),
            contacto: [
                phone ? `Teléfono: ${phone}` : '',
                email ? `Correo: ${email}` : '',
                ...contactLinks.map(link => `Link: ${link}`)
            ].filter(Boolean).join('\n'),
            profesorUid: String(data.profesorUid || '').trim()
        };
    }

    function getEligibilityMessage(user, profile) {
        if (!user || !profile || profile.tipo !== 'pasante') {
            return 'Solo las cuentas de pasante pueden postularse.';
        }

        const applicationProfile = getProfileApplicationData(profile);
        if (!applicationProfile.profesorUid) {
            return 'Vinculá un profesor desde Mi perfil antes de postularte.';
        }
        if (!/^https?:\/\//i.test(applicationProfile.cvUrl)) {
            return 'Subí tu CV desde Mi perfil antes de postularte.';
        }
        if (!applicationProfile.contacto) {
            return 'Completá una forma de contacto en Mi perfil antes de postularte.';
        }
        return '';
    }

    function getScheduleOptions(internship) {
        if (!internship || internship.scheduleFlexible === true || !Array.isArray(internship.scheduleSlots)) {
            return [];
        }

        return internship.scheduleSlots.map((slot, index) => {
            const data = slot && typeof slot === 'object' ? slot : {};
            const days = Array.isArray(data.scheduleDays)
                ? data.scheduleDays.map(day => String(day || '').trim()).filter(Boolean).join(', ')
                : '';
            const start = String(data.scheduleStart || '').trim();
            const end = String(data.scheduleEnd || '').trim();
            const details = [
                days,
                start && end ? `${start} a ${end} h` : ''
            ].filter(Boolean).join(' · ') ||
                String(typeof slot === 'string' ? slot : data.schedule || data.horario || '').trim() ||
                'Horario sin descripción';

            return { index, label: `Horario ${index + 1}: ${details}` };
        });
    }

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, character => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[character]);
    }

    function renderScheduleChoice(internship) {
        const options = getScheduleOptions(internship);
        if (options.length < 2) return '';

        return `<label>Elegí el horario de preferencia
            <select name="scheduleSlotIndex" required>
                <option value="">Seleccioná un horario</option>
                ${options.map(option => `<option value="${option.index}">${escapeHtml(option.label)}</option>`).join('')}
            </select>
        </label>`;
    }

    function getSelectedSchedule(form, internship) {
        const options = getScheduleOptions(internship);
        if (options.length === 0) {
            return { horarioElegido: String(internship && (internship.schedule || internship.horario) || '').trim() };
        }
        if (options.length === 1) {
            return { scheduleSlotIndex: 0, horarioElegido: options[0].label };
        }

        const selectedIndex = form.querySelector('[name="scheduleSlotIndex"]')?.value;
        const index = Number(selectedIndex);
        if (selectedIndex === '' || !Number.isInteger(index) || !options[index]) return null;
        return { scheduleSlotIndex: index, horarioElegido: options[index].label };
    }

    window.DromosApplicationForms = {
        getProfileApplicationData,
        getEligibilityMessage,
        renderScheduleChoice,
        getSelectedSchedule
    };
})();
