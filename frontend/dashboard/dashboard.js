const estadosDashboard = [
    { valor: 'pendiente', etiqueta: 'Pendiente', lista: 'tareas-pendientes' },
    { valor: 'en_proceso', etiqueta: 'En proceso', lista: 'tareas-proceso' },
    { valor: 'completada', etiqueta: 'Finalizada', lista: 'tareas-finalizadas' }
];

function calcularTotales(proyectos, tareas) {
    return {
        proyectos: proyectos.length,
        tareas: tareas.length,
        pendientes: tareas.filter(tarea => tarea.estado === 'pendiente').length,
        finalizadas: tareas.filter(tarea => tarea.estado === 'completada').length
    };
}

function combinarTareas(tareasPropias, tareasAsignadas) {
    const porId = new Map();
    for (const tarea of [...tareasAsignadas, ...tareasPropias]) {
        porId.set(String(tarea.id_tarea), tarea);
    }
    return Array.from(porId.values());
}

function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);

    if (clase) elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;

    return elemento;
}

function mostrarIndicadores(proyectos, tareas) {
    const totales = calcularTotales(proyectos, tareas);

    document.getElementById('total-proyectos').textContent = totales.proyectos;
    document.getElementById('total-tareas').textContent = totales.tareas;
    document.getElementById('pendientes').textContent = totales.pendientes;
    document.getElementById('finalizadas').textContent = totales.finalizadas;
}

function resumirProyectos(proyectos, tareas) {
    const resumen = new Map();

    for (const proyecto of proyectos) {
        resumen.set(String(proyecto.id_proyecto), {
            nombre: proyecto.nombre,
            total: 0,
            porEstado: { pendiente: 0, en_proceso: 0, completada: 0 }
        });
    }

    for (const tarea of tareas) {
        const id = String(tarea.id_proyecto);
        if (!resumen.has(id)) {
            resumen.set(id, {
                nombre: tarea.nombre_proyecto,
                total: 0,
                porEstado: { pendiente: 0, en_proceso: 0, completada: 0 }
            });
        }

        const proyecto = resumen.get(id);
        proyecto.total += 1;
        if (Object.hasOwn(proyecto.porEstado, tarea.estado)) {
            proyecto.porEstado[tarea.estado] += 1;
        }
    }

    return resumen;
}

function mostrarProyectos(proyectos, tareas) {
    const grafica = document.getElementById('grafica-proyectos');
    const lista = document.getElementById('lista-proyectos');
    grafica.replaceChildren();
    lista.replaceChildren();

    const resumen = resumirProyectos(proyectos, tareas);

    if (proyectos.length === 0) {
        lista.append(crearElemento('li', 'vacio', 'Sin proyectos propios.'));
    }

    if (resumen.size === 0) {
        grafica.append(crearElemento('li', 'vacio', 'Sin proyectos para graficar.'));
        return;
    }

    // Todos los proyectos usan la misma escala: dos tareas ocupan el doble que una.
    const maximo = Array.from(resumen.values()).reduce((mayor, proyecto) => Math.max(mayor, proyecto.total), 1);

    for (const proyecto of resumen.values()) {
        const fila = crearElemento('li', 'fila-grafica');
        const barra = crearElemento('div', 'barra');
        barra.style.setProperty('--ancho', `${100 * proyecto.total / maximo}%`);

        const desglose = estadosDashboard.map(estado =>
            `${estado.etiqueta}: ${proyecto.porEstado[estado.valor]}`
        ).join(', ');

        barra.setAttribute('role', 'img');
        barra.setAttribute('aria-label', desglose);
        fila.title = desglose;

        for (const estado of estadosDashboard) {
            const cantidad = proyecto.porEstado[estado.valor];
            if (cantidad === 0) continue;

            const segmento = crearElemento('span', `segmento ${estado.valor}`);
            segmento.style.setProperty('--cantidad', cantidad);
            barra.append(segmento);
        }

        fila.append(
            crearElemento('strong', 'nombre-proyecto', proyecto.nombre),
            barra,
            crearElemento('strong', '', proyecto.total)
        );
        grafica.append(fila);
    }

    for (const { id_proyecto } of proyectos) {
        const proyecto = resumen.get(String(id_proyecto));
        const item = crearElemento('li', 'fila-proyecto');
        const unidad = proyecto.total === 1 ? 'tarea' : 'tareas';

        item.append(
            crearElemento('strong', '', proyecto.nombre),
            crearElemento('span', 'cantidad', `${proyecto.total} ${unidad}`)
        );
        lista.append(item);
    }
}

function mostrarTareas(tareas) {
    for (const estado of estadosDashboard) {
        const lista = document.getElementById(estado.lista);
        lista.replaceChildren();

        const tareasDelEstado = tareas.filter(tarea => tarea.estado === estado.valor);

        if (tareasDelEstado.length === 0) {
            lista.append(crearElemento('li', 'vacio', 'Sin tareas en este estado.'));
            continue;
        }

        for (const tarea of tareasDelEstado) {
            const tarjeta = crearElemento('li', 'tarjeta-tarea');
            tarjeta.append(
                crearElemento('strong', '', tarea.titulo),
                crearElemento('span', '', tarea.nombre_proyecto)
            );
            lista.append(tarjeta);
        }
    }
}

async function cargarDashboard() {
    const mensaje = document.getElementById('mensaje');

    try {
        const respuestas = await Promise.all([
            fetch('/api/proyectos'),
            fetch('/api/tareas'),
            fetch('/api/tareas/asignadas')
        ]);

        if (respuestas.some(respuesta => respuesta.status === 401)) {
            window.location.replace('/login/');
            return;
        }

        if (respuestas.some(respuesta => !respuesta.ok)) {
            throw new Error('No se pudieron consultar los datos.');
        }

        const [proyectos, tareasPropias, tareasAsignadas] = await Promise.all(
            respuestas.map(respuesta => respuesta.json())
        );
        const tareas = combinarTareas(tareasPropias, tareasAsignadas);

        mostrarIndicadores(proyectos, tareas);
        mostrarProyectos(proyectos, tareas);
        mostrarTareas(tareas);

        mensaje.hidden = true;
        document.getElementById('contenido').hidden = false;
    } catch {
        mensaje.classList.add('error');
        mensaje.textContent = 'No se pudo cargar el dashboard. Recarga la página para intentarlo de nuevo.';
    }
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', cargarDashboard);
}

if (typeof module !== 'undefined') {
    module.exports = { calcularTotales, combinarTareas, resumirProyectos };
}