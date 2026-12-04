function normalizarTextoFiltro(valor) {
    return String(valor ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('es')
        .trim();
}

function filtrarTareas(tareas, filtros) {
    const titulo = normalizarTextoFiltro(filtros.titulo);
    const descripcion = normalizarTextoFiltro(filtros.descripcion);
    const responsable = normalizarTextoFiltro(filtros.responsable);

    return tareas.filter(tarea => {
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

        return coincideTitulo &&
            coincideDescripcion &&
            coincideEstado &&
            coincideResponsable &&
            coincideFecha;
    });
}

if (typeof window !== 'undefined') {
    window.filtrarTareas = filtrarTareas;
}

if (typeof module !== 'undefined') {
    module.exports = { filtrarTareas };
}
