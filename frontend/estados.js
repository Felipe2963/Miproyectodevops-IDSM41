const tarea = document.getElementById('tarea');
const estado = document.getElementById('estado');
const actual = document.getElementById('estado-actual');
const guardar = document.getElementById('guardar');
const recargar = document.getElementById('recargar');
const mensaje = document.getElementById('mensaje');
const etiquetas = { pendiente: 'Pendiente', en_proceso: 'En proceso', completada: 'Finalizada' };
let tareas = [];
let ocupado = false;

function informar(texto, error = false) {
    mensaje.textContent = texto;
    mensaje.className = error ? 'error' : 'success';
}

function controles() {
    tarea.disabled = ocupado || !tareas.length;
    estado.disabled = ocupado || !tarea.value;
    guardar.disabled = ocupado || !tarea.value;
    recargar.disabled = ocupado;
}

function seleccionar() {
    const seleccionada = tareas.find(item => String(item.id_tarea) === tarea.value);
    actual.textContent = seleccionada ? etiquetas[seleccionada.estado] : 'Selecciona una tarea';
    estado.value = seleccionada?.estado || 'pendiente';
    controles();
}

async function api(ruta = '', opciones) {
    const respuesta = await fetch(`/api/tareas${ruta}`, opciones);
    if (respuesta.status === 401) {
        window.location.assign('/login/');
        throw new Error('Inicia sesión para continuar.');
    }
    const datos = await respuesta.json();
    if (!respuesta.ok) throw new Error(datos.mensaje || 'No se pudo completar la operación.');
    return datos;
}

async function cargar() {
    ocupado = true;
    controles();
    informar('');
    try {
        tareas = await api();
        tarea.replaceChildren(new Option(tareas.length ? 'Selecciona una tarea' : 'No hay tareas en tus proyectos', ''));
        tareas.forEach(item => tarea.add(new Option(`${item.nombre_proyecto} / ${item.titulo}`, item.id_tarea)));
        seleccionar();
        if (!tareas.length) informar('Primero crea una tarea en uno de tus proyectos.');
    } catch (error) {
        tareas = [];
        tarea.replaceChildren(new Option('No se pudieron cargar las tareas', ''));
        seleccionar();
        informar(error.message, true);
    } finally {
        ocupado = false;
        controles();
    }
}

document.getElementById('estado-form').addEventListener('submit', async evento => {
    evento.preventDefault();
    if (ocupado || !tarea.value) return;
    ocupado = true;
    controles();
    try {
        const resultado = await api(`/${tarea.value}/estado`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado: estado.value })
        });
        const seleccionada = tareas.find(item => String(item.id_tarea) === tarea.value);
        seleccionada.estado = resultado.estado;
        seleccionar();
        informar(resultado.mensaje);
        window.dispatchEvent(new Event('notifications:refresh'));
    } catch (error) { informar(error.message, true); }
    finally {
        ocupado = false;
        controles();
    }
});
tarea.addEventListener('change', () => { informar(''); seleccionar(); });
recargar.addEventListener('click', cargar);
cargar();
