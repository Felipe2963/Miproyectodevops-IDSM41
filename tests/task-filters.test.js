const { filtrarTareas } = require('../frontend/taskFilters');

describe('Filtros de tareas', () => {
    const tareas = [
        {
            id_tarea: 1,
            titulo: 'Preparar informe técnico',
            descripcion: 'Revisar métricas del servicio',
            estado: 'en_proceso',
            responsables: ['Ana Gómez', 'Luis Pérez'],
            fecha_creacion: '2026-12-01 09:30:00'
        },
        {
            id_tarea: 2,
            titulo: 'Preparar informe mensual',
            descripcion: 'Revisar resultados del equipo',
            estado: 'pendiente',
            responsables: ['Ana Gómez'],
            fecha_creacion: '2026-12-01 11:00:00'
        },
        {
            id_tarea: 3,
            titulo: 'Actualizar servicio',
            descripcion: 'Revisar métricas del servicio',
            estado: 'en_proceso',
            responsables: ['Luis Pérez'],
            fecha_creacion: '2026-12-02 09:30:00'
        },
        {
            id_tarea: 4,
            titulo: 'Preparar informe técnico',
            descripcion: 'Revisar métricas del servicio',
            estado: 'en_proceso',
            responsables: [],
            fecha_creacion: '2026-12-01 09:30:00'
        }
    ];

    test('combina los cinco filtros y devuelve solo las tareas coincidentes', () => {
        const resultado = filtrarTareas(tareas, {
            titulo: 'informe TECNICO',
            descripcion: 'metricas',
            estado: 'en_proceso',
            responsable: 'Ana Gómez',
            fechaCreacion: '2026-12-01'
        });

        expect(resultado.map(tarea => tarea.id_tarea)).toEqual([1]);
    });

    test('combina estado, responsable sin asignar y fecha de creación', () => {
        const resultado = filtrarTareas(tareas, {
            titulo: '',
            descripcion: '',
            estado: 'en_proceso',
            responsable: '__sin_asignar__',
            fechaCreacion: '2026-12-01'
        });

        expect(resultado.map(tarea => tarea.id_tarea)).toEqual([4]);
    });

    test('devuelve todas las tareas cuando no hay filtros activos', () => {
        const resultado = filtrarTareas(tareas, {
            titulo: '',
            descripcion: '',
            estado: '',
            responsable: '',
            fechaCreacion: ''
        });

        expect(resultado).toEqual(tareas);
    });
});
