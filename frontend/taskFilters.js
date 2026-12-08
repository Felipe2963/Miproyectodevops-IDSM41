function normalizarTextoFiltro(valor) {
    return String(valor ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('es')
        .trim();
}

function obtenerFechaLocal() {
    const fecha = new Date();
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
}

function clasificarVencimiento(tarea, fechaReferencia = obtenerFechaLocal()) {
    if (tarea.estado === 'completada') {
        return 'completada';
    }

    if (!tarea.fecha_vencimiento) {
        return 'sin_fecha';
    }

    const vencimiento = String(tarea.fecha_vencimiento).slice(0, 10);

    if (vencimiento < fechaReferencia) {
        return 'vencida';
    }

    const fechaLimite = new Date(`${fechaReferencia}T00:00:00Z`);
    fechaLimite.setUTCDate(fechaLimite.getUTCDate() + 7);

    const limite = fechaLimite.toISOString().slice(0, 10);

    if (vencimiento <= limite) {
        return 'proxima';
    }

    return 'al_dia';
}

function ordenarTareas(tareas, orden) {
    const prioridades = {
        baja: 1,
        media: 2,
        alta: 3
    };

    const resultado = [...tareas];

    if (orden === 'fecha_asc' || orden === 'fecha_desc') {
        resultado.sort((a, b) => {
            const fechaA = a.fecha_vencimiento || null;
            const fechaB = b.fecha_vencimiento || null;

            if (!fechaA && !fechaB) return 0;
            if (!fechaA) return 1;
            if (!fechaB) return -1;

            return orden === 'fecha_asc'
                ? fechaA.localeCompare(fechaB)
                : fechaB.localeCompare(fechaA);
        });
    }

    if (orden === 'prioridad_asc' || orden === 'prioridad_desc') {
        resultado.sort((a, b) => {
            const diferencia =
                (prioridades[a.prioridad] || 0) -
                (prioridades[b.prioridad] || 0);

            return orden === 'prioridad_asc'
                ? diferencia
                : -diferencia;
        });
    }

    return resultado;
}

function filtrarTareas(tareas, filtros = {}) {
    const titulo = normalizarTextoFiltro(filtros.titulo);
    const descripcion = normalizarTextoFiltro(filtros.descripcion);
    const responsable = normalizarTextoFiltro(filtros.responsable);
    const fechaReferencia = filtros.fechaReferencia || obtenerFechaLocal();

    const resultado = tareas.filter(tarea => {
        const coincideTitulo = !titulo ||
            normalizarTextoFiltro(tarea.titulo).includes(titulo);

        const coincideDescripcion = !descripcion ||
            normalizarTextoFiltro(tarea.descripcion).includes(descripcion);

        const coincideEstado = !filtros.estado ||
            tarea.estado === filtros.estado;

        const responsables = tarea.responsables || [];

        const coincideResponsable = !responsable ||
            (filtros.responsable === '__sin_asignar__'
                ? responsables.length === 0
                : responsables.some(nombre =>
                    normalizarTextoFiltro(nombre) === responsable
                ));

        const fechaCreacion = String(tarea.fecha_creacion || '').slice(0, 10);

        const coincideFecha = !filtros.fechaCreacion ||
            fechaCreacion === filtros.fechaCreacion;

        const coincidePrioridad = !filtros.prioridad ||
            tarea.prioridad === filtros.prioridad;

        const vencimiento = clasificarVencimiento(tarea, fechaReferencia);

        const coincideVencimiento = !filtros.vencimiento ||
            vencimiento === filtros.vencimiento;

        return coincideTitulo &&
            coincideDescripcion &&
            coincideEstado &&
            coincideResponsable &&
            coincideFecha &&
            coincidePrioridad &&
            coincideVencimiento;
    });

    return ordenarTareas(resultado, filtros.orden);
}

if (typeof window !== 'undefined') {
    window.filtrarTareas = filtrarTareas;
}

if (typeof module !== 'undefined') {
    module.exports = {
        filtrarTareas,
        clasificarVencimiento,
        ordenarTareas
    };
}