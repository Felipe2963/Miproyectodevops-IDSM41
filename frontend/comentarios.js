(() => {
    const tarea = document.getElementById('comentarios-tarea');
    const lista = document.getElementById('comentarios-lista');
    const form = document.getElementById('comentarios-form');
    const contenido = document.getElementById('comentarios-contenido');
    const enviar = document.getElementById('comentarios-enviar');
    const cancelar = document.getElementById('comentarios-cancelar');
    const mensaje = document.getElementById('comentarios-mensaje');
    const formatoFecha = new Intl.DateTimeFormat('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });
    let comentarioEnEdicion = null;

    async function api(ruta, metodo = 'GET', texto) {
        const opciones = { method: metodo };
        if (texto !== undefined) {
            opciones.headers = { 'Content-Type': 'application/json' };
            opciones.body = JSON.stringify({ contenido: texto });
        }
        const respuesta = await fetch(`/api/tareas${ruta}`, opciones);
        if (respuesta.status === 401) window.location.assign('/login/');
        if (respuesta.status === 204) return;
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.mensaje || 'No se pudo completar la operación.');
        return datos;
    }

    function editar(comentario = null) {
        comentarioEnEdicion = comentario?.id_comentario ?? null;
        contenido.value = comentario?.contenido ?? '';
        enviar.textContent = comentario ? 'Guardar cambios' : 'Publicar comentario';
        cancelar.hidden = !comentario;
        if (comentario) contenido.focus();
    }

    async function ejecutar(operacion) {
        tarea.disabled = true;
        form.inert = true;
        lista.inert = true;
        mensaje.textContent = '';
        mensaje.className = '';
        try {
            await operacion();
        } catch (error) {
            mensaje.textContent = error.message;
            mensaje.className = 'error';
        } finally {
            tarea.disabled = tarea.options.length < 2;
            form.inert = false;
            lista.inert = false;
        }
    }

    function rutaTarea() {
        return `/${tarea.value}/comentarios`;
    }

    function boton(etiqueta, clase, accion) {
        const elemento = document.createElement('button');
        elemento.type = 'button';
        elemento.textContent = etiqueta;
        elemento.className = clase;
        elemento.addEventListener('click', accion);
        return elemento;
    }

    async function cargarComentarios() {
        const comentarios = await api(rutaTarea());
        lista.replaceChildren();
        if (!comentarios.length) {
            const aviso = document.createElement('p');
            aviso.className = 'comentarios-vacio';
            aviso.textContent = 'Todavía no hay comentarios.';
            lista.append(aviso);
        }
        for (const comentario of comentarios) {
            const item = document.createElement('article');
            const encabezado = document.createElement('div');
            const autor = document.createElement('strong');
            const fecha = document.createElement('time');
            const texto = document.createElement('p');
            item.className = 'comentario';
            encabezado.className = 'comentario-encabezado';
            autor.textContent = comentario.autor;
            fecha.dateTime = comentario.fecha_publicacion;
            fecha.textContent = formatoFecha.format(new Date(comentario.fecha_publicacion));
            texto.textContent = comentario.contenido;
            encabezado.append(autor, fecha);
            item.append(encabezado, texto);
            if (comentario.propio) {
                const acciones = document.createElement('div');
                acciones.className = 'comentario-acciones';
                acciones.append(
                    boton('Editar', 'edit', () => editar(comentario)),
                    boton('Eliminar', 'delete', () => {
                        if (!window.confirm('¿Eliminar este comentario?')) return;
                        ejecutar(async () => {
                            await api(`${rutaTarea()}/${comentario.id_comentario}`, 'DELETE');
                            if (comentarioEnEdicion === comentario.id_comentario) editar();
                            await cargarComentarios();
                            mensaje.textContent = 'Comentario eliminado.';
                        });
                    })
                );
                item.append(acciones);
            }
            lista.append(item);
        }
    }

    tarea.addEventListener('change', () => ejecutar(async () => {
        editar();
        lista.replaceChildren();
        form.hidden = true;
        if (tarea.value) {
            await cargarComentarios();
            form.hidden = false;
        }
    }));
    cancelar.addEventListener('click', () => editar());
    form.addEventListener('submit', evento => {
        evento.preventDefault();
        ejecutar(async () => {
            const id = comentarioEnEdicion;
            await api(id ? `${rutaTarea()}/${id}` : rutaTarea(), id ? 'PATCH' : 'POST', contenido.value);
            editar();
            await cargarComentarios();
            mensaje.textContent = id ? 'Comentario actualizado.' : 'Comentario publicado.';
        });
    });

    ejecutar(async () => {
        const tareas = await api('/comentarios/disponibles');
        tarea.replaceChildren(new Option(tareas.length ? 'Selecciona una tarea' : 'No hay tareas disponibles', ''));
        for (const item of tareas) {
            tarea.add(new Option(`${item.nombre_proyecto} / ${item.titulo}`, item.id_tarea));
        }
    });
})();
