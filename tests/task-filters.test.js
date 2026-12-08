const {
    filtrarTareas,
    clasificarVencimiento,
    ordenarTareas
} = require('../frontend/taskFilters');

describe('Filtros de tareas', () => {
    const tareasBase = [
        {
            id_tarea: 101,
            titulo: 'Configurar despliegue en Render',
            descripcion: 'Revisar variables de entorno y build',
            estado: 'pendiente',
            responsables: ['Ana', 'Carlos'],
            fecha_creacion: '2026-12-01T10:00:00Z',
            prioridad: 'alta',
            fecha_vencimiento: '2026-12-05'
        },
        {
            id_tarea: 102,
            titulo: 'Documentar API de reportes',
            descripcion: 'Agregar ejemplos de endpoints',
            estado: 'en_progreso',
            responsables: [],
            fecha_creacion: '2026-12-02T14:30:00Z',
            prioridad: 'media',
            fecha_vencimiento: '2026-12-20'
        },
        {
            id_tarea: 103,
            titulo: 'Corregir error de validación',
            descripcion: 'Validar campos vacíos en formulario',
            estado: 'completada',
            responsables: ['Ana'],
            fecha_creacion: '2026-12-03T09:15:00Z',
            prioridad: 'baja',
            fecha_vencimiento: '2026-12-03'
        }
    ];

    test('filtra por título ignorando mayúsculas y acentos', () => {
        const resultado = filtrarTareas(tareasBase, {
            titulo: 'despliegue'
        });

        expect(resultado.map(tarea => tarea.id_tarea)).toEqual([101]);
    });

    test('filtra por estado y responsable', () => {
        const resultado = filtrarTareas(tareasBase, {
            estado: 'pendiente',
            responsable: 'ana'
        });

        expect(resultado.map(tarea => tarea.id_tarea)).toEqual([101]);
    });

    test('filtra tareas sin asignar usando __sin_asignar__', () => {
        const resultado = filtrarTareas(tareasBase, {
            responsable: '__sin_asignar__'
        });

        expect(resultado.map(tarea => tarea.id_tarea)).toEqual([102]);
    });
});

describe('Planificación de tareas', () => {
    const fechaReferencia = '2026-12-04';

    const tareas = [
        {
            id_tarea: 1,
            prioridad: 'alta',
            fecha_vencimiento: '2026-12-05',
            estado: 'pendiente'
        },
        {
            id_tarea: 2,
            prioridad: 'baja',
            fecha_vencimiento: '2026-12-20',
            estado: 'pendiente'
        },
        {
            id_tarea: 3,
            prioridad: 'media',
            fecha_vencimiento: '2026-12-03',
            estado: 'pendiente'
        },
        {
            id_tarea: 4,
            prioridad: 'alta',
            fecha_vencimiento: null,
            estado: 'pendiente'
        },
        {
            id_tarea: 5,
            prioridad: 'media',
            fecha_vencimiento: '2026-12-04',
            estado: 'completada'
        }
    ];

    test('clasifica tareas vencidas, próximas, al día y sin fecha', () => {
        expect(clasificarVencimiento(tareas[2], fechaReferencia))
            .toBe('vencida');

        expect(clasificarVencimiento(tareas[0], fechaReferencia))
            .toBe('proxima');

        expect(clasificarVencimiento(tareas[1], fechaReferencia))
            .toBe('al_dia');

        expect(clasificarVencimiento(tareas[3], fechaReferencia))
            .toBe('sin_fecha');
    });

    test('clasifica las tareas completadas independientemente de su fecha', () => {
        expect(clasificarVencimiento(tareas[4], fechaReferencia))
            .toBe('completada');
    });

    test('filtra tareas por prioridad', () => {
        const resultado = filtrarTareas(tareas, {
            prioridad: 'alta',
            fechaReferencia
        });

        expect(resultado.map(tarea => tarea.id_tarea)).toEqual([1, 4]);
    });

    test('filtra solamente las tareas vencidas', () => {
        const resultado = filtrarTareas(tareas, {
            vencimiento: 'vencida',
            fechaReferencia
        });

        expect(resultado.map(tarea => tarea.id_tarea)).toEqual([3]);
    });

    test('filtra tareas próximas a vencer', () => {
        const resultado = filtrarTareas(tareas, {
            vencimiento: 'proxima',
            fechaReferencia
        });

        expect(resultado.map(tarea => tarea.id_tarea)).toEqual([1]);
    });

    test('ordena por fecha de vencimiento ascendente y deja sin fecha al final', () => {
        const resultado = ordenarTareas(tareas, 'fecha_asc');

        expect(resultado.map(tarea => tarea.id_tarea))
            .toEqual([3, 5, 1, 2, 4]);
    });

    test('ordena por fecha de vencimiento descendente y deja sin fecha al final', () => {
        const resultado = ordenarTareas(tareas, 'fecha_desc');

        expect(resultado.map(tarea => tarea.id_tarea))
            .toEqual([2, 1, 5, 3, 4]);
    });

    test('ordena por prioridad de mayor a menor', () => {
        const resultado = ordenarTareas(tareas, 'prioridad_desc');

        expect(resultado.map(tarea => tarea.id_tarea))
            .toEqual([1, 4, 3, 5, 2]);
    });

    test('ordena por prioridad de menor a mayor', () => {
        const resultado = ordenarTareas(tareas, 'prioridad_asc');

        expect(resultado.map(tarea => tarea.id_tarea))
            .toEqual([2, 3, 5, 1, 4]);
    });

    test('no modifica el arreglo original al ordenar', () => {
        const original = [...tareas];

        ordenarTareas(tareas, 'fecha_asc');

        expect(tareas).toEqual(original);
    });
});