const projectSelect = document.getElementById('task-project');
const taskForm = document.getElementById('task-form');
const taskTable = document.getElementById('tasks-table');
const taskMessage = document.getElementById('task-message');
const taskFilterTitle = document.getElementById('task-filter-title');
const taskFilterDescription = document.getElementById('task-filter-description');
const taskFilterStatus = document.getElementById('task-filter-status');
const taskFilterResponsible = document.getElementById('task-filter-responsible');
const taskFilterCreated = document.getElementById('task-filter-created');
const taskFilterPriority = document.getElementById('task-filter-priority');
const taskFilterDue = document.getElementById('task-filter-due');
const taskSort = document.getElementById('task-sort');
const clearTaskFilters = document.getElementById('clear-task-filters');
const assignedTasksTable = document.getElementById('assigned-tasks-table');
const assignedTasksMessage = document.getElementById('assigned-tasks-message');
const commentsPanel = document.getElementById('comments-panel');
const commentsList = document.getElementById('comments-list');
const commentForm = document.getElementById('comment-form');
const commentMessage = document.getElementById('comment-message');
const sendCommentButton = document.getElementById('send-comment');
const createTaskButton = document.getElementById('create-task');

const assignmentDialog = document.getElementById('assignment-dialog');
const assignmentForm = document.getElementById('assignment-form');
const assignmentUser = document.getElementById('assignment-user');
const assignmentMessage = document.getElementById('assignment-message');
const saveAssignmentButton = document.getElementById('save-assignment');
const closeAssignmentButton = document.getElementById('close-assignment');

const planningDialog = document.getElementById('planning-dialog');
const planningForm = document.getElementById('planning-form');
const planningPriority = document.getElementById('planning-priority');
const planningStart = document.getElementById('planning-start');
const planningDue = document.getElementById('planning-due');
const planningMessage = document.getElementById('planning-message');
const savePlanningButton = document.getElementById('save-planning');
const closePlanningButton = document.getElementById('close-planning');

let tareasProyecto = [];
let tareaSeleccionada = null;
let seleccionAsignacion = null;
let tareaPlanificacionSeleccionada = null;

async function api(url, options = {}) {
    const respuesta = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        }
    });

    let datos = {};
    try {
        datos = await respuesta.json();
    } catch {
        datos = {};
    }

    if (respuesta.status === 401) {
        window.location.assign('/login/');
        throw new Error('Debes iniciar sesión.');
    }

    if (!respuesta.ok) {
        throw new Error(datos.mensaje || `El servidor respondió con HTTP ${respuesta.status}.`);
    }

    return datos;
}

function crearCelda(valor) {
    const celda = document.createElement('td');
    celda.textContent = valor ?? '';
    return celda;
}

function informarTarea(texto, error = false) {
    taskMessage.textContent = texto;
    taskMessage.className = error ? 'error' : 'success';
}

function notificarCambio() {
    window.dispatchEvent(new Event('notifications:refresh'));
}

const estadosTarea = new Map([
    ['pendiente', 'Pendiente'],
    ['en_proceso', 'En proceso'],
    ['completada', 'Completada']
]);

function renderizarTareas() {
    taskTable.replaceChildren();

    if (!projectSelect.value) {
        const fila = document.createElement('tr');
        const celda = crearCelda('Selecciona un proyecto para consultar sus tareas.');
        celda.colSpan = 8;
        fila.appendChild(celda);
        taskTable.appendChild(fila);
        return;
    }

    const tareasFiltradas = filtrarTareas(tareasProyecto, {
        titulo: taskFilterTitle.value,
        descripcion: taskFilterDescription.value,
        estado: taskFilterStatus.value,
        responsable: taskFilterResponsible.value,
        fechaCreacion: taskFilterCreated.value,
        prioridad: taskFilterPriority.value,
        vencimiento: taskFilterDue.value,
        orden: taskSort.value
    });

    if (tareasFiltradas.length === 0) {
        const fila = document.createElement('tr');
        const mensaje = tareasProyecto.length === 0
            ? 'Este proyecto todavía no tiene tareas.'
            : 'No hay tareas que coincidan con los filtros.';
        const celda = crearCelda(mensaje);
        celda.colSpan = 8;
        fila.appendChild(celda);
        taskTable.appendChild(fila);
        return;
    }

    tareasFiltradas.forEach(tarea => {
        const fila = document.createElement('tr');

        const vencimiento = clasificarVencimiento(tarea);

        if (vencimiento === 'vencida') {
            fila.classList.add('task-overdue');
        } else if (vencimiento === 'proxima') {
            fila.classList.add('task-due-soon');
        }

        if (tarea.prioridad === 'alta') {
            fila.classList.add('task-priority-high');
        }

        const responsables = [...(tarea.responsables ?? [])]
            .sort((a, b) => a.localeCompare(b, 'es'));
        const asignadaA = crearCelda(responsables.join(', ') || 'Sin asignar');
        asignadaA.className = 'task-assignees';
        if (responsables.length === 0) {
            const asignar = document.createElement('button');
            asignar.type = 'button';
            asignar.textContent = 'Asignar';
            asignar.className = 'task-dialog-button';
            asignar.dataset.action = 'assign';
            asignar.dataset.id = tarea.id_tarea;
            asignar.setAttribute('aria-haspopup', 'dialog');
            asignar.setAttribute('aria-label', `Asignar responsable a ${tarea.titulo}`);
            asignadaA.append(asignar);
        }
        fila.append(
            crearCelda(tarea.titulo),
            crearCelda(tarea.descripcion),
            crearCelda(estadosTarea.get(tarea.estado)),
            crearCelda(tarea.prioridad),
            crearCelda(tarea.fecha_creacion ? String(tarea.fecha_creacion).slice(0, 10) : '—'),
            crearCelda(tarea.fecha_vencimiento || '—'),
            asignadaA
        );

        const acciones = document.createElement('td');
        const controles = document.createElement('div');
        controles.className = 'task-row-actions';
        const estado = document.createElement('select');
        estado.setAttribute('aria-label', `Nuevo estado para ${tarea.titulo}`);
        estado.dataset.statusId = tarea.id_tarea;
        for (const [valor, etiqueta] of estadosTarea) {
            const opcion = new Option(etiqueta, valor);
            opcion.selected = valor === tarea.estado;
            estado.add(opcion);
        }

        const actualizar = document.createElement('button');
        actualizar.type = 'button';
        actualizar.textContent = 'Actualizar estado';
        actualizar.dataset.action = 'save-status';
        actualizar.dataset.id = tarea.id_tarea;
        actualizar.className = 'secondary';

        const comentarios = document.createElement('button');
        comentarios.type = 'button';
        comentarios.textContent = 'Comentarios';
        comentarios.dataset.action = 'comments';
        comentarios.dataset.id = tarea.id_tarea;
        comentarios.className = 'task-dialog-button';
        comentarios.setAttribute('aria-haspopup', 'dialog');

        const editarPlanificacion = document.createElement('button');
        editarPlanificacion.type = 'button';
        editarPlanificacion.textContent = 'Editar planificación';
        editarPlanificacion.dataset.action = 'edit-planning';
        editarPlanificacion.dataset.id = tarea.id_tarea;
        editarPlanificacion.className = 'task-dialog-button';
        editarPlanificacion.setAttribute('aria-haspopup', 'dialog');

        controles.append(estado, actualizar, comentarios, editarPlanificacion);
        acciones.append(controles);
        fila.appendChild(acciones);
        taskTable.appendChild(fila);
    });
}

function actualizarFiltroResponsable() {
    const responsableSeleccionado = taskFilterResponsible.value;
    const nombres = [...new Set(
        tareasProyecto.flatMap(tarea => tarea.responsables || [])
    )].sort((a, b) => a.localeCompare(b, 'es'));

    taskFilterResponsible.replaceChildren(
        new Option('Todos los responsables', ''),
        new Option('Sin asignar', '__sin_asignar__')
    );
    nombres.forEach(nombre => {
        taskFilterResponsible.add(new Option(nombre, nombre));
    });

    if (
        responsableSeleccionado === '__sin_asignar__' ||
        nombres.includes(responsableSeleccionado)
    ) {
        taskFilterResponsible.value = responsableSeleccionado;
    }
}

async function cargarTareasProyecto() {
    if (commentsPanel.open) commentsPanel.close();
    tareaSeleccionada = null;

    if (!projectSelect.value) {
        tareasProyecto = [];
        actualizarFiltroResponsable();
        createTaskButton.disabled = true;
        renderizarTareas();
        return false;
    }

    createTaskButton.disabled = true;
    informarTarea('Cargando tareas...');

    try {
        const tareas = await api('/api/tareas');
        tareasProyecto = tareas.filter(
            tarea => Number(tarea.id_proyecto) === Number(projectSelect.value)
        );
        actualizarFiltroResponsable();
        createTaskButton.disabled = false;
        renderizarTareas();
        informarTarea('');
        return true;
    } catch (error) {
        tareasProyecto = [];
        actualizarFiltroResponsable();
        renderizarTareas();
        informarTarea(error.message, true);
        return false;
    } finally {
        createTaskButton.disabled = !projectSelect.value;
    }
}

async function cargarProyectos() {
    projectSelect.disabled = true;
    try {
        const proyectos = await api('/api/proyectos');
        projectSelect.replaceChildren(new Option('Selecciona un proyecto', ''));
        proyectos.forEach(proyecto => {
            projectSelect.add(new Option(proyecto.nombre, proyecto.id_proyecto));
        });

        const proyectoInicial = new URLSearchParams(window.location.search).get('proyecto');
        if (proyectos.some(item => String(item.id_proyecto) === proyectoInicial)) {
            projectSelect.value = proyectoInicial;
            document.querySelector('.page-shortcuts [aria-controls="task-editor-panel"]').click();
        }

        projectSelect.disabled = proyectos.length === 0;
        await cargarTareasProyecto();
        if (proyectos.length === 0) {
            informarTarea('Primero crea un proyecto para poder agregar tareas.', true);
        }
    } catch (error) {
        projectSelect.replaceChildren(new Option('No se pudieron cargar los proyectos', ''));
        informarTarea(error.message, true);
    }
}

async function cargarTareasAsignadas() {
    assignedTasksMessage.textContent = '';
    assignedTasksTable.replaceChildren();

    try {
        const tareas = await api('/api/tareas/asignadas');
        if (tareas.length === 0) {
            const fila = document.createElement('tr');
            const celda = crearCelda('No tienes tareas asignadas.');
            celda.colSpan = 5;
            fila.appendChild(celda);
            assignedTasksTable.appendChild(fila);
            return;
        }

        tareas.forEach(tarea => {
            const fila = document.createElement('tr');
            fila.append(
                crearCelda(tarea.titulo),
                crearCelda(tarea.nombre_proyecto),
                crearCelda(tarea.estado),
                crearCelda(tarea.prioridad),
                crearCelda(tarea.fecha_vencimiento)
            );
            assignedTasksTable.appendChild(fila);
        });
    } catch (error) {
        const fila = document.createElement('tr');
        const celda = crearCelda('No se pudieron cargar las tareas asignadas.');
        celda.colSpan = 5;
        fila.appendChild(celda);
        assignedTasksTable.appendChild(fila);
        assignedTasksMessage.textContent = error.message;
        assignedTasksMessage.className = 'error';
    }
}

async function cargarComentarios(tarea) {
    const comentarios = await api(`/api/tareas/${tarea.id_tarea}/comentarios`);
    if (tareaSeleccionada !== tarea || !commentsPanel.open) return;
    commentsList.replaceChildren();
    if (comentarios.length === 0) {
        const item = document.createElement('li');
        item.textContent = 'Todavía no hay comentarios.';
        commentsList.appendChild(item);
        return;
    }

    comentarios.forEach(comentario => {
        const item = document.createElement('li');
        const autor = document.createElement('strong');
        autor.textContent = comentario.nombre;
        const contenido = document.createElement('p');
        contenido.textContent = comentario.contenido;
        const fecha = document.createElement('small');
        fecha.textContent = new Date(comentario.fecha_comentario).toLocaleString('es');
        item.append(autor, contenido, fecha);
        commentsList.appendChild(item);
    });
}

async function abrirComentarios(tarea) {
    const seleccion = { ...tarea };
    tareaSeleccionada = seleccion;
    document.getElementById('selected-task-name').textContent = tarea.titulo;
    commentForm.reset();
    commentMessage.className = '';
    commentMessage.textContent = 'Cargando comentarios...';
    commentsList.replaceChildren();
    sendCommentButton.disabled = true;
    commentsPanel.showModal();

    try {
        await cargarComentarios(seleccion);
        if (tareaSeleccionada === seleccion && commentsPanel.open) commentMessage.textContent = '';
    } catch (error) {
        if (tareaSeleccionada === seleccion && commentsPanel.open) {
            commentMessage.textContent = error.message;
            commentMessage.className = 'error';
        }
    } finally {
        if (tareaSeleccionada === seleccion) sendCommentButton.disabled = false;
    }
}

document.getElementById('close-comments').addEventListener('click', () => commentsPanel.close());
commentsPanel.addEventListener('close', () => {
    if (!commentsPanel.open) tareaSeleccionada = null;
});

projectSelect.addEventListener('change', cargarTareasProyecto);
taskFilterTitle.addEventListener('input', renderizarTareas);
taskFilterDescription.addEventListener('input', renderizarTareas);
taskFilterStatus.addEventListener('change', renderizarTareas);
taskFilterResponsible.addEventListener('change', renderizarTareas);
taskFilterCreated.addEventListener('change', renderizarTareas);
taskFilterPriority.addEventListener('change', renderizarTareas);
taskFilterDue.addEventListener('change', renderizarTareas);
taskSort.addEventListener('change', renderizarTareas);
clearTaskFilters.addEventListener('click', () => {
    taskFilterTitle.value = '';
    taskFilterDescription.value = '';
    taskFilterStatus.value = '';
    taskFilterResponsible.value = '';
    taskFilterCreated.value = '';
    taskFilterPriority.value = '';
    taskFilterDue.value = '';
    taskSort.value = '';
    renderizarTareas();
});
document.getElementById('refresh-assigned-tasks')
    .addEventListener('click', cargarTareasAsignadas);

taskForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!projectSelect.value) return;

    createTaskButton.disabled = true;
    const proyecto = projectSelect.value;
    const datos = {
        titulo: document.getElementById('task-title').value.trim(),
        descripcion: document.getElementById('task-description').value,
        estado: document.getElementById('task-status').value,
        prioridad: document.getElementById('task-priority').value,
        fecha_inicio: document.getElementById('task-start').value || null,
        fecha_vencimiento: document.getElementById('task-due').value || null,
        id_proyecto: Number(proyecto)
    };

    try {
        await api('/api/tareas', {
            method: 'POST',
            body: JSON.stringify(datos)
        });
        taskForm.reset();
        projectSelect.value = proyecto;
        if (await cargarTareasProyecto()) {
            informarTarea('Tarea creada correctamente.');
        } else {
            taskMessage.textContent =
                `Tarea creada, pero no se pudo actualizar la lista: ${taskMessage.textContent}`;
        }
        notificarCambio();
    } catch (error) {
        informarTarea(error.message, true);
    } finally {
        createTaskButton.disabled = !projectSelect.value;
    }
});

async function abrirAsignacion(tarea) {
    const seleccion = { tarea };
    seleccionAsignacion = seleccion;
    document.getElementById('assignment-task').textContent = tarea.titulo;
    assignmentMessage.className = '';
    assignmentMessage.textContent = 'Cargando usuarios...';
    assignmentUser.replaceChildren(new Option('Selecciona un usuario', ''));
    assignmentUser.disabled = true;
    saveAssignmentButton.disabled = true;
    assignmentDialog.showModal();

    try {
        const usuarios = await api('/api/responsables/usuarios');
        if (seleccionAsignacion !== seleccion || !assignmentDialog.open) return;

        for (const usuario of usuarios) {
            assignmentUser.add(new Option(usuario.nombre, usuario.id_usuario));
        }
        assignmentUser.disabled = usuarios.length === 0;
        assignmentMessage.textContent = usuarios.length ? '' : 'No hay usuarios disponibles.';
    } catch (error) {
        if (seleccionAsignacion !== seleccion || !assignmentDialog.open) return;
        assignmentMessage.className = 'error';
        assignmentMessage.textContent = error.message;
    }
}

function abrirPlanificacion(tarea) {
    tareaPlanificacionSeleccionada = tarea;

    document.getElementById('planning-task').textContent = tarea.titulo;

    planningPriority.value = tarea.prioridad || 'media';
    planningStart.value = tarea.fecha_inicio
        ? String(tarea.fecha_inicio).slice(0, 10)
        : '';
    planningDue.value = tarea.fecha_vencimiento
        ? String(tarea.fecha_vencimiento).slice(0, 10)
        : '';

    planningMessage.textContent = '';
    planningMessage.className = '';

    planningDialog.showModal();
}

closePlanningButton.addEventListener('click', () => {
    planningDialog.close();
});

planningDialog.addEventListener('close', () => {
    tareaPlanificacionSeleccionada = null;
});

planningForm.addEventListener('submit', async event => {
    event.preventDefault();

    const tarea = tareaPlanificacionSeleccionada;

    if (!tarea || savePlanningButton.disabled) return;

    const datos = {
        prioridad: planningPriority.value,
        fecha_inicio: planningStart.value || null,
        fecha_vencimiento: planningDue.value || null
    };

    savePlanningButton.disabled = true;
    closePlanningButton.disabled = true;
    planningMessage.textContent = 'Guardando cambios...';
    planningMessage.className = '';

    try {
        const resultado = await api(
            `/api/tareas/${tarea.id_tarea}/planificacion`,
            {
                method: 'PATCH',
                body: JSON.stringify(datos)
            }
        );

        planningDialog.close();

        if (await cargarTareasProyecto()) {
            informarTarea(resultado.mensaje || 'Planificación actualizada correctamente.');
        }

        notificarCambio();
    } catch (error) {
        planningMessage.textContent = error.message;
        planningMessage.className = 'error';
    } finally {
        savePlanningButton.disabled = false;
        closePlanningButton.disabled = false;
    }
});

closeAssignmentButton.addEventListener('click', () => assignmentDialog.close());
assignmentDialog.addEventListener('cancel', event => {
    if (closeAssignmentButton.disabled) event.preventDefault();
});
assignmentUser.addEventListener('change', () => {
    saveAssignmentButton.disabled = !assignmentUser.value;
});

assignmentForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!seleccionAsignacion || !assignmentUser.value || saveAssignmentButton.disabled) return;

    const { tarea } = seleccionAsignacion;
    const usuario = assignmentUser.selectedOptions[0];
    saveAssignmentButton.disabled = true;
    closeAssignmentButton.disabled = true;
    assignmentUser.disabled = true;
    assignmentMessage.className = '';
    assignmentMessage.textContent = 'Guardando asignación...';

    try {
        await api(`/api/responsables/tareas/${tarea.id_tarea}`, {
            method: 'POST',
            body: JSON.stringify({ id_usuario: Number(usuario.value) })
        });
        tarea.responsables = [usuario.textContent];
        assignmentDialog.close();
        actualizarFiltroResponsable();
        renderizarTareas();
        cargarTareasAsignadas();
        notificarCambio();
    } catch (error) {
        assignmentMessage.className = 'error';
        assignmentMessage.textContent = error.message;
    } finally {
        saveAssignmentButton.disabled = false;
        closeAssignmentButton.disabled = false;
        assignmentUser.disabled = false;
    }
});

taskTable.addEventListener('click', async event => {
    const boton = event.target.closest('button[data-action]');
    if (!boton || !taskTable.contains(boton)) return;

    const tarea = tareasProyecto.find(
        item => String(item.id_tarea) === boton.dataset.id
    );
    if (!tarea) return;

    boton.disabled = true;
    try {
        if (boton.dataset.action === 'edit-planning') {
            abrirPlanificacion(tarea);
        } else if (boton.dataset.action === 'comments') {
            await abrirComentarios(tarea);
        } else if (boton.dataset.action === 'assign') {
            await abrirAsignacion(tarea);
        } else if (boton.dataset.action === 'save-status') {
            const estado = taskTable.querySelector(
                `[data-status-id="${boton.dataset.id}"]`
            );
            const resultado = await api(`/api/tareas/${tarea.id_tarea}/estado`, {
                method: 'PATCH',
                body: JSON.stringify({ estado: estado.value })
            });
            if (await cargarTareasProyecto()) {
                informarTarea(resultado.mensaje);
            } else {
                taskMessage.textContent =
                    `${resultado.mensaje} No se pudo actualizar la lista: ${taskMessage.textContent}`;
            }
            notificarCambio();
        }
    } catch (error) {
        informarTarea(error.message, true);
    } finally {
        boton.disabled = false;
    }
});

commentForm.addEventListener('submit', async event => {
    event.preventDefault();
    const tarea = tareaSeleccionada;
    if (!tarea || sendCommentButton.disabled) return;

    sendCommentButton.disabled = true;
    try {
        const contenido = document.getElementById('comment-content').value.trim();
        await api(`/api/tareas/${tarea.id_tarea}/comentarios`, {
            method: 'POST',
            body: JSON.stringify({ contenido })
        });
        notificarCambio();
        if (tareaSeleccionada !== tarea || !commentsPanel.open) return;

        commentForm.reset();
        commentMessage.textContent = 'Comentario publicado.';
        commentMessage.className = 'success';
        try {
            await cargarComentarios(tarea);
        } catch {
            if (tareaSeleccionada === tarea && commentsPanel.open) {
                commentMessage.textContent = 'Comentario publicado. Vuelve a abrir la ventana para actualizar la lista.';
            }
        }
    } catch (error) {
        if (tareaSeleccionada === tarea && commentsPanel.open) {
            commentMessage.textContent = error.message;
            commentMessage.className = 'error';
        }
    } finally {
        if (tareaSeleccionada === tarea) sendCommentButton.disabled = false;
    }
});

cargarProyectos();
cargarTareasAsignadas();