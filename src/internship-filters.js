(function () {
    const filterDefinitions = [
        {
            key: 'type',
            label: '¿Qué estás buscando?',
            options: [
                ['pasantia', 'Pasantía'],
                ['empresa', 'Empresa']
            ]
        },
        {
            key: 'rating',
            label: 'Calificación mínima',
            options: [
                ['0', 'Todas'],
                ['4', '4 estrellas o más'],
                ['3', '3 estrellas o más'],
                ['2', '2 estrellas o más'],
                ['1', '1 estrella o más']
            ]
        },
        {
            key: 'paid',
            label: 'Remuneración',
            options: [
                ['', 'Todas'],
                ['paid', 'Paga'],
                ['unpaid', 'Sin especificar o no paga']
            ]
        },
        {
            key: 'date',
            label: 'Fecha de publicación',
            options: [
                ['newest', 'Más recientes primero'],
                ['oldest', 'Más antiguas primero']
            ]
        },
        {
            key: 'source',
            label: 'Tipo de publicación',
            options: [
                ['', 'Todas'],
                ['oficial', 'Oficiales'],
                ['profesor', 'Subidas por profesores']
            ]
        },
        { key: 'area', label: 'Área', options: [['', 'Todas']] },
        {
            key: 'modality',
            label: 'Modalidad',
            options: [
                ['', 'Todas'],
                ['Presencial', 'Presencial'],
                ['Virtual', 'Virtual'],
                ['Híbrida', 'Híbrida']
            ]
        },
        {
            key: 'schedule',
            label: 'Horario',
            options: [
                ['', 'Todos'],
                ['Mañana', 'Mañana'],
                ['Tarde', 'Tarde']
            ]
        },
        {
            key: 'deadline',
            label: 'Fecha límite',
            options: [
                ['', 'Todas'],
                ['open', 'Con plazo vigente'],
                ['closed', 'Plazo vencido']
            ]
        }
    ];

    function text(value) {
        return String(value ?? '').trim();
    }

    function locationText(internship) {
        const value = internship.location ?? internship.ubicacion;
        if (value && typeof value === 'object') {
            return text(value.city || value.ciudad || value.address || value.direccion ||
                value.latitude || value.lat);
        }
        return text(value);
    }

    function timestamp(value) {
        if (value && typeof value.toMillis === 'function') return value.toMillis();
        if (value && typeof value.toDate === 'function') return value.toDate().getTime();
        if (value && value.seconds) return value.seconds * 1000;
        const parsed = Date.parse(text(value));
        return Number.isNaN(parsed) ? 0 : parsed;
    }

    function creationTime(internship) {
        return timestamp(internship.createdAt || internship.created || internship.fechaCreacion ||
            internship.fecha || internship.timestamp);
    }

    function periodForTime(value) {
        const time = text(value).match(/^(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/i);
        if (!time) return '';
        let hour = Number(time[1]);
        const minutes = Number(time[2] || 0);
        const meridiem = (time[3] || '').toLocaleLowerCase('en').replace(/\./g, '');
        if (minutes > 59 || (meridiem && (hour < 1 || hour > 12)) ||
            (!meridiem && (hour < 0 || hour > 23))) return '';
        if (meridiem === 'am') hour = hour === 12 ? 0 : hour;
        else if (meridiem === 'pm') hour = hour === 12 ? 12 : hour + 12;
        return hour < 12 ? 'Mañana' : 'Tarde';
    }

    function schedulePeriods(internship) {
        if (internship.scheduleFlexible === true) return [];
        const slots = Array.isArray(internship.scheduleSlots) && internship.scheduleSlots.length
            ? internship.scheduleSlots
            : [internship];
        const periods = new Set();
        slots.forEach(slot => {
            if (slot.scheduleFlexible === true) return;
            const structuredPeriod = periodForTime(slot.scheduleStart);
            if (structuredPeriod) periods.add(structuredPeriod);
            const schedule = text(slot.schedule || slot.horario || (!Array.isArray(internship.scheduleSlots) ? internship.schedule || internship.horario : ''))
                .toLocaleLowerCase('es')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '');
            if (/\bmanana\b|\bmatutino\b/.test(schedule)) periods.add('Mañana');
            if (/\btarde\b|\bvespertino\b/.test(schedule)) periods.add('Tarde');

            const ranges = schedule.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:a|hasta|[-–])\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/gi);
            for (const range of ranges) {
                const start = periodForTime(`${range[1]}${range[2] ? `:${range[2]}` : ''}${range[3] ? ` ${range[3]}` : ''}`);
                if (start) periods.add(start);
            }
        });
        return [...periods];
    }

    function valuesFor(internship, key) {
        if (key === 'area') return text(internship.categoria || internship.field || internship.area || internship.rubro);
        if (key === 'modality') {
            const modality = text(internship.modalidad || internship.mode || locationText(internship))
                .toLocaleLowerCase('es')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '');
            if (/presencial|in.?person|on.?site/.test(modality)) return 'Presencial';
            if (/virtual|remot|online|distancia/.test(modality)) return 'Virtual';
            if (/hibrid/.test(modality)) return 'Híbrida';
            return '';
        }
        if (key === 'schedule') return schedulePeriods(internship).join(' ');
        return '';
    }

    function setOptions(select, values, placeholder) {
        const selected = select.value;
        const options = [['', placeholder], ...values.map(value => [value, value])];
        if (selected && !values.includes(selected)) options.push([selected, selected]);
        select.replaceChildren(...options.map(([value, label]) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = label;
            return option;
        }));
        select.value = selected;
        syncDropdown(select);
    }

    function syncDropdown(select) {
        const field = select.closest('.internship-filter-field');
        if (!field) return;
        const trigger = field.querySelector('.internship-filter-trigger');
        const listbox = field.querySelector('[role="listbox"]');
        if (!trigger || !listbox) return;

        const selectedOption = select.selectedOptions[0];
        trigger.querySelector('.internship-filter-trigger-label').textContent = selectedOption?.textContent || '';
        listbox.replaceChildren(...[...select.options].map((option, index) => {
            const item = document.createElement('button');
            item.className = 'internship-filter-option';
            item.type = 'button';
            item.id = `${select.id}-option-${index}`;
            item.setAttribute('role', 'option');
            item.setAttribute('aria-selected', String(option.value === select.value));
            item.textContent = option.textContent;
            item.addEventListener('click', () => {
                select.value = option.value;
                syncDropdown(select);
                listbox.hidden = true;
                trigger.setAttribute('aria-expanded', 'false');
                trigger.focus();
                select.dispatchEvent(new Event('change', { bubbles: true }));
            });
            item.addEventListener('keydown', event => {
                if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
                event.preventDefault();
                const items = [...listbox.querySelectorAll('.internship-filter-option')];
                const nextIndex = (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
                items[nextIndex].focus();
            });
            return item;
        }));
    }

    function mount(panel, internships) {
        const params = new URLSearchParams(window.location.search);
        panel.innerHTML = `<div class="internship-filter-grid">${filterDefinitions.map(definition => `
            <div class="internship-filter-field">
                <label id="${panel.id}-${definition.key}-label" for="${panel.id}-${definition.key}-trigger">${definition.label}</label>
                <select class="internship-filter-native" id="${panel.id}-${definition.key}" data-filter="${definition.key}" aria-hidden="true" tabindex="-1">
                    ${definition.options.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
                </select>
                <button class="internship-filter-trigger" id="${panel.id}-${definition.key}-trigger" type="button" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="${panel.id}-${definition.key}-label ${panel.id}-${definition.key}-trigger">
                    <span class="internship-filter-trigger-label"></span><span class="internship-filter-chevron" aria-hidden="true"></span>
                </button>
                <div class="internship-filter-options" role="listbox" aria-labelledby="${panel.id}-${definition.key}-label" hidden></div>
            </div>
        `).join('')}
        <button class="internship-filter-clear" type="button">Limpiar filtros</button></div>`;

        filterDefinitions.forEach(definition => {
            const select = panel.querySelector(`[data-filter="${definition.key}"]`);
            const parameter = definition.key === 'type' ? 'type' : definition.key;
            const initialValue = params.get(parameter);
            if (initialValue !== null) select.value = initialValue;
            else if (definition.key === 'type') select.value = 'pasantia';
        });
        updateOptions(panel, internships);
        filterDefinitions.forEach(({ key }) => {
            const select = panel.querySelector(`[data-filter="${key}"]`);
            syncDropdown(select);
            const field = select.closest('.internship-filter-field');
            const trigger = field.querySelector('.internship-filter-trigger');
            const listbox = field.querySelector('[role="listbox"]');

            trigger.addEventListener('click', () => {
                const willOpen = listbox.hidden;
                panel.querySelectorAll('[role="listbox"]').forEach(openList => {
                    openList.hidden = true;
                    openList.closest('.internship-filter-field')
                        .querySelector('.internship-filter-trigger').setAttribute('aria-expanded', 'false');
                });
                listbox.hidden = !willOpen;
                trigger.setAttribute('aria-expanded', String(willOpen));
                if (willOpen) {
                    const selected = listbox.querySelector('[aria-selected="true"]') || listbox.querySelector('[role="option"]');
                    selected?.focus();
                }
            });
            trigger.addEventListener('keydown', event => {
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    if (listbox.hidden) trigger.click();
                    else (listbox.querySelector('[aria-selected="true"]') || listbox.querySelector('[role="option"]'))?.focus();
                }
            });
            listbox.addEventListener('keydown', event => {
                if (event.key !== 'Escape') return;
                listbox.hidden = true;
                trigger.setAttribute('aria-expanded', 'false');
                trigger.focus();
            });
            select.addEventListener('change', () => syncDropdown(select));
        });
        panel.addEventListener('click', event => {
            if (event.target.closest('.internship-filter-field')) return;
            panel.querySelectorAll('[role="listbox"]').forEach(listbox => {
                listbox.hidden = true;
                listbox.closest('.internship-filter-field')
                    .querySelector('.internship-filter-trigger').setAttribute('aria-expanded', 'false');
            });
        });
        panel.querySelector('.internship-filter-clear').addEventListener('click', () => {
            filterDefinitions.forEach(definition => {
                const select = panel.querySelector(`[data-filter="${definition.key}"]`);
                select.value = definition.key === 'date' ? 'newest'
                    : definition.key === 'rating' ? '0'
                        : definition.key === 'type' ? 'pasantia' : '';
                syncDropdown(select);
            });
            panel.dispatchEvent(new Event('filtersreset', { bubbles: true }));
        });
    }

    function updateOptions(panel, internships) {
        [
            ['area', 'Todas', item => valuesFor(item, 'area')]
        ].forEach(([key, placeholder, getter]) => {
            const select = panel.querySelector(`[data-filter="${key}"]`);
            const values = [...new Set(internships.map(getter).filter(Boolean))]
                .sort((a, b) => a.localeCompare(b, 'es'));
            setOptions(select, values, placeholder);
        });
    }

    function read(panel) {
        return Object.fromEntries(filterDefinitions.map(({ key }) => [
            key,
            panel.querySelector(`[data-filter="${key}"]`).value
        ]));
    }

    function matches(internship, filters, query) {
        const searchText = text(query).toLocaleLowerCase('es');
        const searchableValues = filters.type === 'empresa'
            ? [internship.company, internship.empresa]
            : [
                internship.title, internship.titulo, internship.description, internship.descripcion,
                internship.detailedDescription, locationText(internship), valuesFor(internship, 'area'),
                valuesFor(internship, 'modality'), valuesFor(internship, 'schedule')
            ];
        const searchableText = searchableValues.map(value => text(value).toLocaleLowerCase('es')).join(' ');
        const isProfessor = internship.source === 'profesor' || internship.tipoPublicacion === 'profesor';
        const rating = Number(internship.ratingAverage || internship.rating || 0);
        const paid = internship.paid === true || internship.remunerada === true ||
            text(internship.remuneracion).toLocaleLowerCase('es') === 'paga';
        const deadlineValue = internship.fechaLimite || internship.fechaLimitePostulacion ||
            internship.fechaCierre || internship.deadline || internship.applicationDeadline || internship.fechaFin;
        let deadlineTime = deadlineValue ? timestamp(deadlineValue) : 0;
        if (typeof deadlineValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(deadlineValue)) {
            deadlineTime += 24 * 60 * 60 * 1000;
        }

        if (searchText && !searchableText.includes(searchText)) return false;
        if (filters.rating && rating < Number(filters.rating)) return false;
        if (filters.paid === 'paid' && !paid) return false;
        if (filters.paid === 'unpaid' && paid) return false;
        if (filters.source === 'profesor' && !isProfessor) return false;
        if (filters.source === 'oficial' && isProfessor) return false;
        if (filters.area && valuesFor(internship, 'area') !== filters.area) return false;
        if (filters.modality && valuesFor(internship, 'modality') !== filters.modality) return false;
        if (filters.schedule && !schedulePeriods(internship).includes(filters.schedule)) return false;
        if (filters.deadline === 'open' && deadlineTime && deadlineTime <= Date.now()) return false;
        if (filters.deadline === 'closed' && (!deadlineTime || deadlineTime > Date.now())) return false;
        return true;
    }

    function filter(internships, query, panel) {
        const filters = read(panel);
        const result = internships.filter(internship => matches(internship, filters, query));
        return result.sort((a, b) => {
            const dateOrder = creationTime(a) - creationTime(b);
            return filters.date === 'oldest' ? dateOrder : -dateOrder;
        });
    }

    function writeQuery(params, panel) {
        const filters = read(panel);
        Object.entries(filters).forEach(([key, value]) => {
            if (value && !(key === 'type' && value === 'pasantia') &&
                !(key === 'rating' && value === '0') && !(key === 'date' && value === 'newest')) {
                params.set(key, value);
            }
        });
    }

    window.DromosInternshipFilters = { mount, updateOptions, filter, read, writeQuery };
})();
