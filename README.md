# MyProyectoDevOps — IDSM41

![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-222222?logo=express)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Jest](https://img.shields.io/badge/Pruebas-Jest-C21325?logo=jest)
![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-blue)

Aplicación web para la **gestión de proyectos, tareas y colaboración entre usuarios**, desarrollada como proyecto integrador de Gestión de Procesos de Software en la Universidad Tecnológica de Ciudad Juárez (UTCJ). Centraliza la planificación, asignación, seguimiento y comunicación del trabajo, mientras aplica control de versiones, pruebas automatizadas e integración continua (CI).

> **Versión del paquete:** 1.0.0 · **Estado:** desarrollo académico. La guía técnica describe la implementación del repositorio revisado, no un servicio público en producción.

## Contenido

- [Funcionalidades](#funcionalidades)
- [Arquitectura y tecnologías](#arquitectura-y-tecnologías)
- [Inicio rápido](#inicio-rápido)
- [Uso de la aplicación](#uso-de-la-aplicación)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Pruebas e integración continua](#pruebas-e-integración-continua)
- [Documentación](#documentación)
- [Contribución](#contribución)
- [Autores](#autores)
- [Licencia](#licencia)
- [Registro de actividades (auditoría)](#registro-de-actividades-auditoría)

## Funcionalidades

| Módulo | Capacidades implementadas |
| --- | --- |
| Autenticación | Inicio y cierre de sesión, consulta de sesión activa y validación de contraseñas con bcrypt. |
| Proyectos | Creación, consulta, edición y eliminación de proyectos propios; estados y fechas. |
| Tareas | CRUD de tareas de proyectos propios, prioridad, fechas de inicio y vencimiento, filtros y ordenación. |
| Responsables | Asignación, sustitución y eliminación de responsables; varios usuarios por tarea y consulta de tareas asignadas. |
| Estados | Actualización de tareas entre pendiente, en proceso y completada. |
| Comentarios | Publicación, consulta, edición y eliminación de comentarios propios; menciones mediante correo. |
| Notificaciones | Avisos de asignación, cambios de estado, menciones y vencimientos; contador de no leídas. |
| Dashboard | Indicadores, distribución por proyecto y tareas agrupadas por estado. |
| Auditoría | Registro de inicio de sesión, creación de proyectos y tareas y cambios mediante la ruta específica de estado; historial personal por API. |

No existe un formulario de registro público ni un CRUD de usuarios en la versión revisada: las cuentas se aprovisionan en MySQL. La [guía integral](docs/Guia_Integral_del_Proyecto.md#5-crear-el-primer-usuario) explica cómo crear la primera cuenta de forma reproducible.

## Arquitectura y tecnologías

```mermaid
flowchart LR
    U[Usuario / navegador] --> F[HTML, CSS y JavaScript]
    F -->|HTTP / JSON y cookie| A[Node.js + Express]
    A --> S[Autenticación y sesiones]
    A --> R[Rutas de negocio]
    R --> P[Pool MySQL2]
    P --> D[(MySQL)]
    G[GitHub Actions] --> T[Jest + Supertest]
    T --> A
```

| Capa | Tecnología |
| --- | --- |
| Frontend | HTML5, CSS3 y JavaScript nativo, sin paso de compilación. |
| Backend | Node.js 24 (versión de CI), Express 5 y API REST. |
| Persistencia | MySQL, MySQL2, esquema relacional InnoDB y variables de entorno con dotenv. |
| Autenticación | bcryptjs y express-session. |
| Calidad | Jest 30 y Supertest 7; pruebas opcionales con MySQL real. |
| DevOps | Git, GitHub, Pull Requests y GitHub Actions. |

## Inicio rápido

### Requisitos

- Git y Node.js **24** con npm (para reproducir el entorno de CI).
- MySQL Server 8.x; MySQL Workbench o cliente `mysql` para ejecutar SQL.
- Navegador web actualizado y acceso al puerto de la aplicación (3000 por defecto).

### 1. Descargar e instalar

```bash
git clone https://github.com/Felipe2963/Miproyectodevops-IDSM41.git
cd Miproyectodevops-IDSM41
npm ci
```

### 2. Preparar MySQL

Inicia el servicio MySQL. Abre `database/schema.sql` en MySQL Workbench y ejecútalo completo para crear `myproyectodevops` y sus ocho tablas. Alternativamente, desde Bash o CMD (no PowerShell con redirección `<`):

```bash
mysql -u root -p < database/schema.sql
```

Si ya tienes una base instalada, consulta las migraciones y precauciones en la [guía integral](docs/Guia_Integral_del_Proyecto.md#4-configurar-mysql-y-las-variables-de-entorno).

### 3. Configurar el entorno

En PowerShell:

```powershell
Copy-Item .env.example .env
```

En Linux/macOS:

```bash
cp .env.example .env
```

Edita `.env` con tus propios datos:

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=TU_CONTRASEÑA_LOCAL
DB_NAME=myproyectodevops
PORT=3000
```

No publiques `.env`. `root` se muestra únicamente como ejemplo local; para otros entornos utiliza una cuenta de aplicación con permisos limitados. `PORT` es opcional. Para una configuración persistente de sesión, consulta la guía técnica.

### 4. Crear un usuario, verificar e iniciar

El esquema **no incluye usuarios iniciales**. Sigue [Crear el primer usuario](docs/Guia_Integral_del_Proyecto.md#5-crear-el-primer-usuario) para generar un hash bcrypt y registrar una cuenta local; no almacenes contraseñas en texto plano.

```bash
node database/verify.js
npm test
npm start
```

Abre **[http://localhost:3000](http://localhost:3000)** e inicia sesión con la cuenta creada. Detén el servidor con `Ctrl+C`. Si necesitas acceder desde otra computadora de la red, consulta [Acceso desde la red local](docs/Guia_Integral_del_Proyecto.md#7-acceso-desde-la-red-local).

## Uso de la aplicación

| Pantalla | Ruta | Uso |
| --- | --- | --- |
| Inicio de sesión | `/login/` | Acceso con correo y contraseña. |
| Dashboard | `/dashboard` | Resumen de proyectos y tareas. |
| Proyectos | `/projects` | Administración de proyectos propios. |
| Tareas | `/tareas` | Tareas propias y asignadas, planificación y comentarios. |
| Responsables | `/responsables` | Gestión de asignaciones. |
| Estados | `/estados` | Cambio de estado de tareas propias. |
| Notificaciones | `/notificaciones` | Consulta y marcado de avisos como leídos. |

Flujo habitual: iniciar sesión → crear un proyecto → crear tareas → asignar responsables → planificar fechas y prioridad → cambiar estados y colaborar mediante comentarios → revisar el dashboard y los avisos.

Las rutas de negocio de la API requieren una sesión. El propietario administra sus proyectos y tareas; los responsables pueden consultar las tareas asignadas y colaborar mediante comentarios.

## Estructura del repositorio

```text
Miproyectodevops-IDSM41/
├── .github/workflows/pruebas.yml  # Integración continua
├── backend/                     # Rutas REST y servicios
├── database/                    # Conexión, esquema, migraciones y verificación
├── docs/                        # Manual técnico y documentación por módulo
├── frontend/                    # Páginas, estilos y lógica del navegador
│   └── dashboard/               # Panel de seguimiento
├── tests/                       # Suites Jest / Supertest
│   └── integration/             # Pruebas con MySQL real
├── .env.example                 # Plantilla local de configuración
├── .gitignore                   # Exclusiones de Git
├── app.js                       # Entrada del servidor Express
├── package.json                 # Dependencias y scripts
├── package-lock.json            # Versiones bloqueadas
├── LICENSE                      # Licencia MIT
└── README.md
```

## Pruebas e integración continua

| Comando | Propósito |
| --- | --- |
| `npm ci` | Instalar dependencias según el archivo de bloqueo. |
| `npm start` | Iniciar el servidor HTTP. |
| `npm test` | Ejecutar todas las suites Jest secuencialmente. |
| `npm test -- tests/server.test.js` | Ejecutar solo las pruebas del servidor. |
| `node database/verify.js` | Verificar una conexión real a MySQL. |
| `node database/test-crud.js` | Insertar, consultar y eliminar un usuario temporal en una base de desarrollo. |

El workflow [`pruebas.yml`](.github/workflows/pruebas.yml) se ejecuta en Pull Requests y pushes a `develop`, sobre Ubuntu con Node.js 24. Instala con `npm ci` y ejecuta `npm test`. Las pruebas automatizadas ordinarias no necesitan una base MySQL operativa; los scripts de integración real son independientes.

La raíz `/` redirige a `/login/` con HTTP 302. Si las pruebas antiguas esperan HTTP 200 y JSON en la raíz, deben actualizarse al contrato actual, no eliminarse. Consulta la guía para diagnosticar las diferencias entre Windows y CI.

> **Alcance DevOps:** se incluye CI de pruebas. No se encontraron en la versión revisada Dockerfile, configuración de despliegue automático, workflow de releases ni instrumentación de Prometheus/Grafana/Loki/OpenTelemetry. Estas capacidades se consideran posibles ampliaciones, no funcionalidades verificadas.

## Documentación

| Documento | Contenido |
| --- | --- |
| **[Guía integral del proyecto](docs/Guia_Integral_del_Proyecto.md)** | Arquitectura, requisitos, instalación, cuenta inicial, uso, API, base de datos, pruebas, CI, seguridad y resolución de problemas. |
| [Instalación de la base de datos](docs/Instalacion_Base_Datos.md) | Guía complementaria de MySQL y conexión. |
| [API de proyectos](docs/API_Proyectos.md) | CRUD y pruebas de proyectos. |
| [Asignación de responsables](docs/Responsables.md) | Uso, API e integración del módulo. |
| [Cambio de estado](docs/Cambio_Estado.md) | Estados, operaciones y verificación. |

## Contribución

El flujo de trabajo académico utiliza `main`, `develop` y ramas `feature/*` para funcionalidades. Crea cambios a partir de `develop`, ejecuta las pruebas, abre un Pull Request hacia `develop` y solicita revisión antes de integrar. La liberación hacia `main` se coordina con el equipo y la docente.

```bash
git switch develop
git pull origin develop
git switch -c feature/mi-mejora
# Realizar cambios y ejecutar npm test
git add <archivos-modificados>
git commit -m "feat: describir la mejora"
git push -u origin feature/mi-mejora
```

Mantén los cambios acotados, documenta las nuevas rutas, evita subir credenciales y no integres cambios con pruebas fallidas.

## Autores

Proyecto desarrollado por estudiantes de la asignatura **Gestión de Procesos de Software**.

**Profesor(a):** Sueisen Ibeth Barraza Rojas
**Grupo:** IDSM41
**Universidad:** UTCJ
**Periodo:** Mayo-agosto 2026

---

## Licencia

Este proyecto se distribuye bajo la licencia MIT.x  

## Registro de actividades (auditoría)

El backend registra automáticamente las siguientes acciones de usuarios autenticados:

- `INICIO_SESION`: inicio de sesión exitoso.
- `CREAR_PROYECTO`: creación de un proyecto.
- `CREAR_TAREA`: creación de una tarea.
- `CAMBIAR_ESTADO`: cambio de estado de una tarea, incluyendo estado anterior y nuevo.

### Preparar la base de datos

Ejecuta el script `database/schema.sql` en MySQL. Si la base de datos ya existe, puedes ejecutar únicamente el bloque `CREATE TABLE IF NOT EXISTS registros_actividad` que aparece al final del archivo.

### Consultar el historial

Con una sesión iniciada, realiza una petición `GET /api/actividades`. La API devuelve hasta los últimos 200 registros del usuario autenticado; no permite consultar el historial de otros usuarios.

### Pruebas

Ejecuta `npm test`. Las pruebas de creación de proyecto y cambio de estado comprueban también que se invoque el registro de auditoría.
