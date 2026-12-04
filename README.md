# MyProyectoDevOps

Sistema web para la administración y seguimiento de tareas, desarrollado como proyecto integrador para la asignatura **Gestión de Procesos de Software**. El proyecto implementa prácticas de desarrollo colaborativo y DevOps, incluyendo control de versiones, integración continua (CI), entrega y despliegue continuo (CD), monitoreo y evaluación del rendimiento.

---

## Objetivo del proyecto

Desarrollar una aplicación web que permita gestionar proyectos y tareas mientras se aplican prácticas profesionales de ingeniería de software y DevOps.

---

## Funcionalidades

- Inicio de sesión de usuarios.
- Administración de usuarios.
- Administración de proyectos.
- Gestión de tareas.
- Búsqueda y filtrado de tareas por nombre, descripción, estado, responsable y fecha de creación.
- Asignación de responsables.
- Cambio de estado de tareas.
- Notificaciones por asignaciones, cambios de estado y menciones en comentarios.
- Dashboard de seguimiento.
- Registro de actividades.
- API REST.

---

## Tecnologías

### Backend

- Node.js
- Express.js

### Frontend

- HTML5
- CSS3
- Bootstrap
- JavaScript

### Base de datos

- MySQL
- MySQL2
- Dotenv

### Control de versiones

- Git
- GitHub

### Integración y despliegue continuo

- GitHub Actions
- Render

### Monitoreo

- Prometheus
- Grafana
- Loki
- OpenTelemetry

---

## Estructura del proyecto

```text
Miproyectodevops-IDSM41/
│
├── .github/
│   └── workflows/
│
├── backend/
├── frontend/
│
├── database/
│   ├── connection.js
│   ├── schema.sql
│   ├── verify.js
│   └── test-crud.js
│
├── docs/
│   └── INSTALACION_BASE_DATOS.md
│
├── tests/
│   └── server.test.js
│
├── .env.example
├── .gitignore
├── app.js
├── package.json
├── package-lock.json
└── README.md
```

---

## Flujo de trabajo

El proyecto utiliza la estrategia Git Flow.

```text
main
│
develop
│
├── feature/login
├── feature/users
├── feature/projects
├── feature/tasks
├── feature/dashboard
└── feature/base-datos
```

Cada funcionalidad se desarrolla en una rama independiente y posteriormente se integra mediante Pull Requests.

---

## Metodología de desarrollo

El equipo trabajará mediante:

- Git Flow.
- Pull Requests.
- Code Review.
- Integración de cambios mediante Merge autorizado.
- Integración Continua (CI).
- Entrega Continua (CD).
- Despliegue automatizado.

---

## Instalación del proyecto

### 1. Clonar el repositorio

```bash
git clone https://github.com/Felipe2963/Miproyectodevops-IDSM41.git
```

### 2. Entrar al directorio

```bash
cd Miproyectodevops-IDSM41
```

### 3. Instalar dependencias

```bash
npm install
```

#### 4. Configurar la base de datos

Antes de ejecutar el backend, es necesario instalar MySQL Server, crear la base de datos y configurar las variables de entorno.

Consultar la siguiente documentación:

[**Guía de instalación y configuración de la base de datos**](docs/Instalacion_Base_Datos.md)

### 5. Verificar la conexión

```bash
node database/verify.js
```

### 6. Ejecutar las pruebas

```bash
npm test
```

### 7. Iniciar el servidor

```bash
npm start
```

---

## Configuración de la base de datos

El proyecto utiliza MySQL como sistema de administración de bases de datos.

La estructura se encuentra en:

```text
database/schema.sql
```

La conexión se configura mediante:

```text
database/connection.js
```

Las credenciales se almacenan localmente en el archivo `.env`, el cual está excluido del repositorio por seguridad.

Cada integrante debe crear su propio archivo `.env` utilizando `.env.example` como plantilla y configurar sus credenciales de MySQL.

**Importante:** la base de datos local no se comparte automáticamente entre los integrantes. Cada persona debe ejecutar el script SQL para crear su propia estructura.

---

## Documentación

La documentación técnica del proyecto se encuentra en la carpeta `docs/`.

| Documento                                                         | Descripción                                                           |
| ----------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Instalación de la base de datos](docs/Instalacion_Base_Datos.md) | Instalación de MySQL, creación de tablas y configuración de conexión. |

---

## Organización del equipo

Cada integrante desarrollará funcionalidades en ramas independientes mediante Pull Requests y revisiones de código antes de integrar los cambios a las ramas correspondientes.

---

## Estado del proyecto

🚧 En desarrollo.

---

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
