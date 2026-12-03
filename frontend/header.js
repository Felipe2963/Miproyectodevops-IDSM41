const nombreUsuario = document.getElementById('header-user-name');
const botonCerrarSesion = document.getElementById('logout-button');
const mensajeHeader = document.getElementById('header-message');
const enlaceNotificaciones = document.getElementById('header-notifications-link');
const contadorNotificaciones = document.getElementById('header-notification-count');

function actualizarContadorNotificaciones(contador) {
    contadorNotificaciones.textContent = String(contador);
    enlaceNotificaciones.setAttribute(
        'aria-label',
        `Notificaciones: ${contador} sin leer`
    );
}

async function cargarUsuario() {
    try {
        const respuesta = await fetch('/api/auth/sesion', {
            credentials: 'same-origin'
        });

        if (respuesta.status === 401) {
            window.location.replace('/login/');
            return;
        }

        const datos = await respuesta.json();
        if (!respuesta.ok) {
            throw new Error(datos.mensaje || 'No se pudo cargar el usuario.');
        }

        nombreUsuario.textContent = datos.usuario.nombre;
    } catch {
        mensajeHeader.textContent = 'No se pudo cargar el usuario.';
    }
}

async function cargarContadorNotificaciones() {
    try {
        const respuesta = await fetch('/api/notificaciones', {
            credentials: 'same-origin'
        });

        if (respuesta.status === 401) {
            window.location.replace('/login/');
            return;
        }

        const datos = await respuesta.json();
        if (!respuesta.ok) {
            throw new Error(
                datos.mensaje || 'No se pudo cargar el contador de notificaciones.'
            );
        }

        if (!Number.isInteger(datos.contador_no_leidas) || datos.contador_no_leidas < 0) {
            throw new Error('El servidor devolvió un contador de notificaciones inválido.');
        }

        actualizarContadorNotificaciones(datos.contador_no_leidas);
    } catch {
        mensajeHeader.textContent = 'No se pudo cargar el contador de notificaciones.';
    }
}

window.addEventListener('notifications:updated', event => {
    actualizarContadorNotificaciones(event.detail);
});

window.addEventListener('notifications:refresh', cargarContadorNotificaciones);

botonCerrarSesion.addEventListener('click', async () => {
    botonCerrarSesion.disabled = true;
    mensajeHeader.textContent = '';

    try {
        const respuesta = await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'same-origin'
        });

        if (!respuesta.ok) {
            const datos = await respuesta.json();
            throw new Error(datos.mensaje || 'No se pudo cerrar sesión.');
        }

        window.location.replace('/login/');
    } catch (error) {
        mensajeHeader.textContent =
            error.message || 'No se pudo cerrar sesión. Intenta nuevamente.';
        botonCerrarSesion.disabled = false;
    }
});

if (!document.getElementById('notification-count')) {
    cargarContadorNotificaciones();
}

cargarUsuario();
