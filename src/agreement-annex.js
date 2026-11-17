function agreementDateParts(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) throw new Error('Completá las fechas del anexo.');
    const year = Number(match[1]);
    const monthNumber = Number(match[2]);
    const day = Number(match[3]);
    const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (year < 1 || monthNumber < 1 || monthNumber > 12 || day < 1 || day > daysInMonth[monthNumber - 1]) {
        throw new Error('La fecha del anexo no es válida.');
    }
    return { year: match[1], month: months[monthNumber - 1], day: String(day) };
}

function agreementDayInWords(day) {
    const days = [
        '', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
        'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete',
        'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés',
        'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho',
        'veintinueve', 'treinta', 'treinta y uno'
    ];
    if (!Number.isInteger(day) || day < 1 || day >= days.length) {
        throw new Error('La fecha de firma no es válida.');
    }
    return days[day];
}

function escapeAgreementXmlText(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

async function generateAgreementAnnexPdf(agreement, companyName, student, values) {
    if (!window.PDFLib || !window.JSZip || !window.docx || !window.html2canvas) {
        throw new Error('No se pudieron cargar las herramientas para generar el anexo. Recargá la página e intentá nuevamente.');
    }
    const response = await fetch('./assets/modelo-convenio-especifico.docx');
    if (!response.ok) throw new Error('No se pudo cargar el modelo del anexo.');
    const docxZip = await JSZip.loadAsync(await response.arrayBuffer());
    const documentFile = docxZip.file('word/document.xml');
    if (!documentFile) throw new Error('El modelo del anexo no contiene el documento esperado.');
    let documentXml = await documentFile.async('string');
    const start = agreementDateParts(agreement.fechaInicio);
    const end = agreementDateParts(agreement.fechaFin);
    const signed = agreementDateParts(values.annexSigningDate);
    const studentName = String(student.name || student.nombre || '').trim();
    if (!studentName) throw new Error('El alumno seleccionado no tiene un nombre en su ficha.');
    const practiceType = values.annexPracticeType === 'PRACTICA' ? 'PRÁCTICAS' : 'PASANTÍAS';
    const oldSchedule = [
        values.annexScheduleDays,
        values.annexScheduleStart && values.annexScheduleEnd
            ? `de ${values.annexScheduleStart} a ${values.annexScheduleEnd}`
            : ''
    ].filter(Boolean).join(', ');
    const templateValues = {
        annexFrameworkNumber: values.annexFrameworkNumber,
        annexSchoolName: values.annexSchoolName,
        annexSchoolRepresentative: values.annexSchoolRepresentative,
        annexSchoolRepresentativeDni: values.annexSchoolRepresentativeDni,
        annexSchoolRepresentativeRole: values.annexSchoolRepresentativeRole,
        annexSchoolAddress: values.annexSchoolAddress,
        annexSchoolLocality: values.annexSchoolLocality,
        companyName,
        annexCompanyCuit: values.annexCompanyCuit,
        annexCompanyRepresentative: values.annexCompanyRepresentative,
        annexCompanyRepresentativeDni: values.annexCompanyRepresentativeDni,
        annexCompanyRepresentativeRole: values.annexCompanyRepresentativeRole,
        annexCompanyAddress: values.annexCompanyAddress,
        annexCompanyLocality: values.annexCompanyLocality,
        studentName,
        annexStudentDni: values.annexStudentDni,
        annexStudentAddress: values.annexStudentAddress,
        annexStudentLocality: values.annexStudentLocality,
        annexStudentAge: values.annexStudentAge,
        annexStudentYear: values.annexStudentYear,
        annexStudentDivision: values.annexStudentDivision,
        annexStudentSpecialty: values.annexStudentSpecialty,
        annexStudentShift: values.annexStudentShift,
        annexGuardianName: values.annexGuardianName,
        annexGuardianDni: values.annexGuardianDni,
        annexPracticeType: practiceType,
        annexDurationHours: values.annexDurationHours,
        annexStartDate: `${start.day} de ${start.month} del ${start.year}`,
        annexEndDate: `${end.day} de ${end.month} del ${end.year}`,
        annexWorkplace: values.annexWorkplace,
        annexScheduleDescription: values.annexScheduleDescription || oldSchedule,
        annexStipend: new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(Number(values.annexStipend)),
        annexTutorName: values.annexTutorName,
        annexTutorDni: values.annexTutorDni,
        annexInstructorName: values.annexInstructorName,
        annexInstructorDni: values.annexInstructorDni,
        annexSigningCity: values.annexSigningCity,
        annexSigningDay: signed.day,
        annexSigningDayWords: agreementDayInWords(Number(signed.day)),
        annexSigningMonth: signed.month,
        annexSigningYear: signed.year
    };
    Object.entries(templateValues).forEach(([key, value]) => {
        const placeholder = `{{${key}}}`;
        if (!documentXml.includes(placeholder)) {
            throw new Error(`El modelo del anexo no contiene el campo ${key}.`);
        }
        documentXml = documentXml.split(placeholder).join(escapeAgreementXmlText(value));
    });
    if (/\{\{[^{}]+\}\}/.test(documentXml)) {
        throw new Error('El modelo del anexo tiene campos sin completar.');
    }
    docxZip.file('word/document.xml', documentXml);
    const filledDocx = await docxZip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
    const renderRoot = document.createElement('div');
    const styleContainer = document.createElement('style');
    renderRoot.setAttribute('aria-hidden', 'true');
    renderRoot.style.position = 'fixed';
    renderRoot.style.left = '0';
    renderRoot.style.top = '0';
    renderRoot.style.zIndex = '-1';
    renderRoot.style.pointerEvents = 'none';
    document.body.appendChild(renderRoot);
    document.head.appendChild(styleContainer);
    try {
        await window.docx.renderAsync(await filledDocx.arrayBuffer(), renderRoot, styleContainer, {
            className: 'agreement-docx-page',
            inWrapper: false,
            breakPages: true
        });
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        const sections = Array.from(renderRoot.querySelectorAll('.agreement-docx-page'));
        if (!sections.length) throw new Error('No se pudieron renderizar las páginas del modelo.');
        const pages = [];
        sections.forEach(section => {
            const article = section.querySelector('article');
            if (!article) throw new Error('No se pudo leer el contenido de una sección del modelo.');
            const sectionStyle = window.getComputedStyle(section);
            const maxContentHeight = parseFloat(sectionStyle.minHeight) -
                parseFloat(sectionStyle.paddingTop) - parseFloat(sectionStyle.paddingBottom);
            if (!Number.isFinite(maxContentHeight) || maxContentHeight <= 0) {
                throw new Error('El modelo del anexo tiene dimensiones de página inválidas.');
            }
            const blocks = Array.from(article.children);
            let group = [];
            const appendPage = () => {
                if (!group.length) return;
                const page = section.cloneNode(false);
                page.style.height = sectionStyle.minHeight;
                page.style.overflow = 'hidden';
                const pageArticle = article.cloneNode(false);
                group.forEach(block => pageArticle.appendChild(block.cloneNode(true)));
                page.appendChild(pageArticle);
                renderRoot.appendChild(page);
                pages.push(page);
                group = [];
            };
            blocks.forEach(block => {
                const groupTop = group.length ? group[0].getBoundingClientRect().top : 0;
                const blockBottom = block.getBoundingClientRect().bottom;
                if (group.length && blockBottom - groupTop > maxContentHeight) appendPage();
                group.push(block);
            });
            appendPage();
        });
        sections.forEach(section => section.remove());
        const pdfDocument = await PDFLib.PDFDocument.create();
        for (const page of pages) {
            const width = page.offsetWidth;
            const height = page.offsetHeight;
            if (!width || !height) throw new Error('Una página del modelo quedó sin dimensiones.');
            const canvas = await window.html2canvas(page, {
                backgroundColor: '#ffffff',
                scale: 2,
                useCORS: true,
                width,
                height,
                windowWidth: width,
                windowHeight: height
            });
            const pageWidth = width * 0.75;
            const pageHeight = height * 0.75;
            const pdfPage = pdfDocument.addPage([pageWidth, pageHeight]);
            const image = await pdfDocument.embedPng(canvas.toDataURL('image/png'));
            pdfPage.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
            canvas.width = 0;
            canvas.height = 0;
        }
        return await pdfDocument.save();
    } finally {
        renderRoot.remove();
        styleContainer.remove();
    }
}

function downloadAgreementAnnexPdf(pdfBytes, studentName) {
    const safeStudentName = String(studentName || 'alumno')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'alumno';
    const url = URL.createObjectURL(new Blob([pdfBytes], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `anexo-${safeStudentName}.pdf`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
