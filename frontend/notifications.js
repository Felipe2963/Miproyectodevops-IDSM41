const notificationCount = document.getElementById('notification-count');
const notificationList = document.getElementById('notification-list');
const notificationMessage = document.getElementById('notification-message');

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

const tiposNotificacion = new Map([
    ['asignacion', 'Asignación'],
    ['cambio_estado', 'Cambio de estado'],
    ['mencion', 'Mención']
]);

function crearNotificacion(notificacion) {
    const item = document.createElement('li');
    item.className = notificacion.leida ? 'notification-item' : 'notification-item unread';

    const cuerpo = document.createElement('div');
    const detalle = document.createElement('div');
    detalle.className = 'notification-details';

    const tipo = document.createElement('span');
    tipo.className = 'notification-type';
    tipo.textContent = tiposNotificacion.get(notificacion.tipo) || 'Notificación';

    detalle.append(tipo);
    const fechaCreacion = new Date(notificacion.fecha_creacion);
    if (notificacion.fecha_creacion && !Number.isNaN(fechaCreacion.getTime())) {
        const fecha = document.createElement('time');
        fecha.dateTime = fechaCreacion.toISOString();
        fecha.textContent = fechaCreacion.toLocaleString('es');
        detalle.append(fecha);
    }

    const contenido = document.createElement('p');
    contenido.textContent = notificacion.contenido;
    cuerpo.append(detalle, contenido);
    item.append(cuerpo);

    if (notificacion.leida) {
        const estado = document.createElement('span');
        estado.className = 'notification-state';
        estado.textContent = 'Leída';
        item.append(estado);
    } else {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.textContent = 'Marcar como leída';
        boton.dataset.id = notificacion.id_notificacion;
        boton.className = 'notification-action';
        item.append(boton);
    }

    return item;
}

function mostrarEstadoLista(texto) {
    const item = document.createElement('li');
    item.className = 'notification-placeholder';
    item.textContent = texto;
    notificationList.replaceChildren(item);
}

async function cargarNotificaciones() {
    notificationMessage.textContent = '';
    notificationMessage.className = '';

    try {
        const resultado = await api('/api/notificaciones');
        notificationCount.textContent = String(resultado.contador_no_leidas);
        window.dispatchEvent(new CustomEvent('notifications:updated', {
            detail: resultado.contador_no_leidas
        }));
        notificationList.replaceChildren();

        if (resultado.notificaciones.length === 0) {
            mostrarEstadoLista('No tienes notificaciones.');
            return;
        }

        resultado.notificaciones.forEach(notificacion => {
            notificationList.appendChild(crearNotificacion(notificacion));
        });
    } catch (error) {
        notificationMessage.textContent = error.message;
        notificationMessage.className = 'error';
        mostrarEstadoLista('No se pudieron cargar las notificaciones.');
    }
}

document.getElementById('refresh-notifications')
    .addEventListener('click', cargarNotificaciones);

notificationList.addEventListener('click', async event => {
    const boton = event.target.closest('button[data-id]');
    if (!boton || !notificationList.contains(boton)) return;

    boton.disabled = true;
    try {
        await api(`/api/notificaciones/${boton.dataset.id}/leida`, {
            method: 'PATCH'
        });
        await cargarNotificaciones();
    } catch (error) {
        notificationMessage.textContent = error.message;
        notificationMessage.className = 'error';
        boton.disabled = false;
    }
});

cargarNotificaciones();
