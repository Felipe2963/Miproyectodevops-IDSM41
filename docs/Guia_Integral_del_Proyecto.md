# Guía integral del proyecto MyProyectoDevOps

**Manual técnico, de instalación y de operación**  
**Versión del paquete:** 1.0.0 · **Grupo:** IDSM41 · **Asignatura:** Gestión de Procesos de Software · **Institución:** UTCJ

[Volver al README](../README.md)

## Índice

1. [Descripción y alcance](#1-descripción-y-alcance)
2. [Arquitectura y organización del código](#2-arquitectura-y-organización-del-código)
3. [Requisitos e instalación de dependencias](#3-requisitos-e-instalación-de-dependencias)
4. [Configurar MySQL y las variables de entorno](#4-configurar-mysql-y-las-variables-de-entorno)
5. [Crear el primer usuario](#5-crear-el-primer-usuario)
6. [Ejecutar la aplicación](#6-ejecutar-la-aplicación)
7. [Acceso desde la red local](#7-acceso-desde-la-red-local)
8. [Manual de uso](#8-manual-de-uso)
9. [Modelo de datos](#9-modelo-de-datos)
10. [Referencia de la API](#10-referencia-de-la-api)
11. [Pruebas y validación](#11-pruebas-y-validación)
12. [Control de versiones e integración continua](#12-control-de-versiones-e-integración-continua)
13. [Seguridad, mantenimiento y despliegue](#13-seguridad-mantenimiento-y-despliegue)
14. [Solución de problemas](#14-solución-de-problemas)
15. [Lista de comprobación y documentación complementaria](#15-lista-de-comprobación-y-documentación-complementaria)

## 1. Descripción y alcance

MyProyectoDevOps es una aplicación web para administrar proyectos y organizar tareas de manera colaborativa. Permite a cada usuario gestionar su trabajo, asignarlo a otras cuentas registradas y seguir su progreso por medio de estados, fechas, prioridades, comentarios, notificaciones e indicadores. También permite consultar registros de actividad asociados a la propia cuenta.

El objetivo académico es integrar la construcción de una aplicación funcional con prácticas de ingeniería de software: separación de responsabilidades, control de versiones, revisión de código, pruebas automatizadas y ejecución de un pipeline de integración continua.

**Alcance de este manual:** describe los archivos y el comportamiento de la versión 1.0.0 revisada. Los procedimientos de instalación y administración se proponen a partir de su código y configuración. No se presupone que exista un despliegue público, un pipeline de CD ni una instalación previa de MySQL. Las recomendaciones de producción se diferencian de lo ya implementado.

### 1.1 Perfiles y permisos

| Perfil o relación | Comportamiento |
| --- | --- |
| Visitante sin sesión | Puede acceder al formulario de login; las páginas principales redirigen al login y las API privadas rechazan la solicitud. |
| Usuario autenticado | Administra sus proyectos y tareas, recibe avisos y consulta su historial. |
| Propietario del proyecto | Crea, modifica y elimina sus proyectos y tareas; asigna responsables y modifica planificación y estados. |
| Responsable asignado | Consulta sus tareas asignadas, incluso de proyectos ajenos, y puede participar en sus comentarios. No adquiere permisos generales de edición del proyecto. |
| Autor de comentario | Puede editar o eliminar sus comentarios mientras conserve acceso a la tarea. |

La tabla `usuarios` distingue los valores `administrador` y `usuario`; la sesión incluye el rol. Sin embargo, los módulos revisados aplican principalmente reglas de propiedad y asignación, no un panel administrativo con privilegios globales. No hay registro público de cuentas ni CRUD de usuarios.

## 2. Arquitectura y organización del código

### 2.1 Arquitectura lógica

```mermaid
flowchart TD
    B[Navegador web] -->|Solicitudes HTTP| A[app.js / Express]
    A --> M[JSON y middleware de sesión]
    M --> F[Páginas y recursos estáticos]
    M --> R[Rutas API REST]
    R --> L[Autenticación y autorización]
    L --> N[Proyectos, tareas, responsables y comentarios]
    N --> V[Notificaciones y auditoría]
    N --> C[database/connection.js]
    V --> C
    L --> C
    C --> D[(MySQL / InnoDB)]
    F -->|HTML, CSS y JavaScript| B
```

El navegador consume rutas del mismo servidor mediante `fetch`; no es necesario iniciar un servidor de frontend independiente. Express entrega las páginas y procesa las peticiones JSON. El middleware de sesión identifica al usuario mediante la cookie `devops.sid`. Cada módulo ejecuta consultas parametrizadas a través del pool de MySQL2 y devuelve una respuesta al navegador.

`app.js` exporta la instancia `app`, lo que permite que Supertest la utilice sin arrancar el servidor con `npm start`. La llamada a `app.listen` se ejecuta solo cuando se inicia directamente el archivo.

### 2.2 Mapa de archivos principales

| Archivo o carpeta | Responsabilidad |
| --- | --- |
| `app.js` | Configura Express, monta rutas, middleware, páginas y recursos estáticos; inicia el servidor. |
| `backend/login.js` | Verifica credenciales bcrypt, crea/regenera sesión, consulta sesión y cierra sesión. |
| `backend/session.js` | Cookie, secreto de sesión, duración y almacenamiento en memoria. |
| `backend/projects.js` | CRUD, validación de proyectos y comprobación de propietario. |
| `backend/tasks.js` | CRUD de tareas, tareas asignadas, planificación y cambios de estado. |
| `backend/responsables.js` | Usuarios disponibles y administración de asignaciones. |
| `backend/comments.js` | Comentarios, permisos de acceso y menciones mediante correo. |
| `backend/notifications.js` | Bandeja, contador, generación de recordatorios y lectura. |
| `backend/notificationService.js` | Tipos y textos de avisos, inserción para destinatarios. |
| `backend/audit.js` | Servicio de escritura de registros de auditoría. |
| `backend/activities.js` | API de lectura del historial del usuario autenticado. |
| `database/connection.js` | Carga `.env`, configura un pool MySQL2 con hasta diez conexiones. |
| `database/schema.sql` | Creación de base de datos, ocho tablas, índices y relaciones. |
| `database/migration_notificaciones.sql` | Incorporación de comentarios y notificaciones a bases anteriores. |
| `database/migration_registros_actividad.sql` | Incorporación del historial de auditoría. |
| `database/verify.js`, `database/test-crud.js` | Verificación de conexión y operaciones básicas reales. |
| `frontend/index.html`, `frontend/login.js` | Formulario y lógica de inicio de sesión. |
| `frontend/projects.*`, `frontend/tasks.*`, `frontend/responsables.*` | Interfaces y lógica de proyectos, tareas y asignaciones. |
| `frontend/taskFilters.js` | Búsqueda, filtros y clasificación/ordenación de tareas en el cliente. |
| `frontend/estados.*`, `frontend/comentarios.*`, `frontend/notifications.*` | Estados, comentarios y notificaciones. |
| `frontend/dashboard/` | HTML, CSS y lógica de indicadores y gráficos. |
| `frontend/header.js`, `frontend/sections.js` | Sesión, navegación, avisos y paneles de interfaz. |
| `tests/*.test.js` | Pruebas automatizadas de estructura, rutas y funciones. |
| `tests/integration/` | Pruebas optativas de responsables y comentarios contra MySQL real. |
| `.github/workflows/pruebas.yml` | Pipeline de pruebas en GitHub Actions. |
| `package.json`, `package-lock.json` | Scripts npm y dependencias declaradas/bloqueadas. |

### 2.3 Dependencias

Versiones observadas en `package-lock.json` (el archivo `package.json` declara rangos semánticos):

| Paquete | Versión bloqueada | Función |
| --- | --- | --- |
| express | 5.3.0 | Servidor HTTP y rutas. |
| express-session | 1.19.0 | Gestión de sesiones. |
| bcryptjs | 3.0.3 | Generación y verificación de hashes de contraseña. |
| mysql2 | 3.24.6 | Conexión, pool y consultas SQL. |
| dotenv | 18.0.10 | Carga de variables de entorno. |
| jest | 30.5.2 | Ejecución de pruebas. |
| supertest | 7.3.2 | Solicitudes HTTP de prueba. |

El frontend utiliza HTML, CSS y JavaScript nativos. No se requiere React, Angular, un bundler ni una instalación global de Jest.

## 3. Requisitos e instalación de dependencias

### 3.1 Requisitos previos

| Recurso | Recomendación |
| --- | --- |
| Sistema operativo | Windows 10/11, Linux o macOS con Node.js y MySQL compatibles. Los ejemplos principales usan PowerShell. |
| Node.js | Rama 24, para coincidir con GitHub Actions. |
| npm | El incluido con Node.js. |
| MySQL Server | 8.x; el documento histórico de responsables registra una prueba con MySQL 8.4.13. |
| Cliente SQL | MySQL Workbench (opcional) o cliente `mysql`. Workbench no sustituye al servidor. |
| Git | Para clonar y actualizar el repositorio. |
| Navegador | Actualizado, con JavaScript y cookies habilitados. |
| Red | Acceso a npm para instalar paquetes; puerto 3000 libre y conexión al servidor MySQL. |

No se define un mínimo oficial de RAM, CPU o espacio en el código; dimensiona el entorno según la carga y las necesidades de MySQL. No se requiere Docker ni un servicio de nube para la ejecución local.

Instala las herramientas desde sus sitios oficiales: [Node.js](https://nodejs.org/), [Git](https://git-scm.com/), [MySQL Community](https://dev.mysql.com/downloads/) y, opcionalmente, [MySQL Workbench](https://dev.mysql.com/downloads/workbench/).

Comprueba en una terminal:

```powershell
node --version
npm --version
git --version
mysql --version
```

Si el cliente `mysql` no está en PATH, puedes usar Workbench. En Windows, si PowerShell bloquea `npm.ps1`, usa `npm.cmd` en lugar de cambiar políticas de seguridad globales.

### 3.2 Clonar el repositorio

```powershell
git clone https://github.com/Felipe2963/Miproyectodevops-IDSM41.git
cd Miproyectodevops-IDSM41
```

Si ya tienes el repositorio, abre su raíz (la carpeta que contiene `package.json`) y verifica `git status` antes de actualizar. Para contribuir a una rama existente, consulta el apartado 12.

### 3.3 Instalar dependencias

```powershell
npm ci
```

`npm ci` utiliza el archivo de bloqueo y recrea `node_modules`. Es el método recomendado para instalaciones reproducibles. `npm install` es apropiado cuando se cambian dependencias intencionalmente; revisa y registra también el cambio en `package-lock.json`.

No copies `node_modules` entre Windows y Linux: pueden existir componentes específicos de plataforma. Instala las dependencias en el equipo de destino.

## 4. Configurar MySQL y las variables de entorno

### 4.1 Iniciar el servicio MySQL

Instala MySQL Server, define una contraseña de administración y verifica que el servicio esté iniciado. En Windows puedes buscarlo en `services.msc`; su nombre depende de la instalación (por ejemplo, `MySQL80` o `MySQL84`). El puerto habitual es 3306.

Si utilizas Workbench, crea una conexión con el host y puerto correctos e inicia sesión con una cuenta que tenga permisos para crear el esquema. Para una instalación local habitual: `localhost`, puerto `3306`.

### 4.2 Crear el esquema

**Instalación nueva:** abre [`database/schema.sql`](../database/schema.sql) en Workbench y ejecuta el archivo completo. Crea la base `myproyectodevops` con codificación `utf8mb4` y ocho tablas InnoDB.

También puedes importar con el cliente `mysql`. En Bash o CMD:

```bash
mysql -u root -p < database/schema.sql
```

En PowerShell, inicia el cliente y utiliza `SOURCE` (desde la raíz del proyecto; si falla una ruta relativa, usa la ruta absoluta con `/`):

```powershell
mysql -u root -p
```

```sql
SOURCE database/schema.sql;
USE myproyectodevops;
SHOW TABLES;
```

El esquema no contiene registros iniciales. Para iniciar sesión debes crear una cuenta, como se indica en el apartado 5.

### 4.3 Actualizar una base existente

Antes de modificar un esquema con datos, genera un respaldo y comprueba las tablas y columnas existentes. Los archivos SQL usan `CREATE TABLE IF NOT EXISTS`, por lo que volver a ejecutar `schema.sql` no elimina datos, pero tampoco altera automáticamente tablas antiguas incompletas.

| Archivo | Cuándo utilizarlo |
| --- | --- |
| `schema.sql` | Instalación desde cero o creación de tablas faltantes. |
| `migration_notificaciones.sql` | Base existente que aún no tiene las tablas `comentarios` y `notificaciones`. |
| `migration_registros_actividad.sql` | Base anterior que aún no tiene `registros_actividad`. |

Los scripts incluyen `USE myproyectodevops`. Si empleas otro nombre de base, ajusta de forma deliberada el esquema y las migraciones antes de ejecutarlos. No basta con cambiar `DB_NAME` para crear las tablas en otra base.

### 4.4 Crear el archivo `.env`

PowerShell:

```powershell
Copy-Item .env.example .env
```

Linux/macOS:

```bash
cp .env.example .env
```

Si `.env` ya existe, consérvalo y revisa sus valores en vez de sobrescribirlo. Ejemplo de configuración de desarrollo (reemplaza los valores de ejemplo):

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=TU_CONTRASEÑA_LOCAL
DB_NAME=myproyectodevops
PORT=3000
SESSION_SECRET=REEMPLAZAR_POR_UN_SECRETO_ALEATORIO
NODE_ENV=development
```

| Variable | Valor predeterminado o comportamiento |
| --- | --- |
| `DB_HOST` | `localhost`. |
| `DB_PORT` | `3306`. |
| `DB_USER` | `root` en el código; usa una cuenta limitada en instalaciones compartidas. |
| `DB_PASSWORD` | Cadena vacía si no se define; sustituir por la contraseña real. |
| `DB_NAME` | `myproyectodevops`. |
| `PORT` | `3000`; puerto HTTP de Express. |
| `SESSION_SECRET` | Se genera aleatoriamente por proceso si falta; conviene fijarlo como secreto de entorno. |
| `NODE_ENV` | Si vale `production`, la cookie requiere HTTPS. Para desarrollo HTTP local, usa `development` o déjalo sin definir. |

Los cinco parámetros `DB_*` están en `.env.example`; los tres últimos son opciones reconocidas por la aplicación, aunque no figuran en esa plantilla. Puedes generar un secreto local con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Pega el resultado únicamente en tu configuración privada. Si una contraseña contiene `#` u otros caracteres especiales, delimita su valor con comillas adecuadas en `.env`. No publiques ese archivo ni sus valores.

### 4.5 Comprobar conexión y CRUD básico

```powershell
node database/verify.js
```

El script consulta `DATABASE()` y `VERSION()`. Debe informar una conexión correcta, la base seleccionada y la versión de MySQL. Es una verificación real, a diferencia de las pruebas simuladas.

Opcionalmente, solo en una base de desarrollo:

```powershell
node database/test-crud.js
```

Inserta un usuario temporal, consulta su registro y lo elimina. No crea una cuenta utilizable para iniciar sesión: su hash es un texto de prueba. Revisa el código de salida y cualquier mensaje de error.

## 5. Crear el primer usuario

El sistema utiliza bcrypt para verificar contraseñas. Como no hay registro público ni datos semilla, crea una cuenta inicial desde el cliente SQL. El procedimiento siguiente no requiere modificar el código ni almacenar contraseñas en texto plano en la base.

1. Desde la raíz del proyecto, después de `npm ci`, genera una contraseña aleatoria y su hash:

   ```powershell
   node -e "const p=require('node:crypto').randomBytes(18).toString('base64url'); console.log('Contrasena:',p); console.log('Hash:',require('bcryptjs').hashSync(p,12))"
   ```

   Guarda la contraseña generada de forma privada. Copia únicamente el hash para el siguiente paso; evita compartir capturas de la salida.

2. Ejecuta en Workbench o en el cliente MySQL, sustituyendo `PEGAR_HASH_BCRYPT_AQUI` por el resultado completo (normalmente empieza por `$2b$`):

   ```sql
   USE myproyectodevops;
   INSERT INTO usuarios (nombre, correo, password_hash, rol)
   VALUES ('Usuario de desarrollo', 'usuario@example.test',
           'PEGAR_HASH_BCRYPT_AQUI', 'usuario');
   ```

3. Verifica el alta sin mostrar el hash:

   ```sql
   SELECT id_usuario, nombre, correo, rol
   FROM usuarios
   WHERE correo = 'usuario@example.test';
   ```

4. Inicia sesión con el correo `usuario@example.test` y la contraseña generada en el paso 1, una vez iniciado el servidor.

Para probar asignaciones y menciones, repite el proceso con otra cuenta, un correo único (por ejemplo, `responsable@example.test`) y una contraseña diferente. El rol `administrador` no activa por sí solo una interfaz administrativa adicional en esta implementación.

## 6. Ejecutar la aplicación

En la raíz del proyecto:

```powershell
npm test
npm start
```

`npm start` ejecuta `node app.js`. El mensaje normal indica que el servidor está funcionando en `http://localhost:3000` (o el puerto configurado). Abre [http://localhost:3000](http://localhost:3000). La ruta principal devuelve una redirección HTTP 302 y el navegador carga `/login/`. Ingresa la cuenta del apartado anterior.

La ejecución es de un único proceso Node.js, sin un frontend separado. MySQL debe permanecer disponible. Para detenerlo utiliza `Ctrl+C`; al reiniciarlo se pierden las sesiones que estaban en memoria.

Para cambiar el puerto de forma temporal en Windows:

```powershell
$env:PORT = '3001'
npm start
```

Visita `http://localhost:3001`. Al terminar puedes limpiar la variable con `Remove-Item Env:PORT`. Si usas `.env`, evita mantener valores contradictorios en la terminal: dotenv no reemplaza normalmente variables de proceso existentes.

## 7. Acceso desde la red local

El servidor revisado llama a `app.listen(PORT)` sin restringir el host a `127.0.0.1`; Node puede escuchar en interfaces de red disponibles. Si tu versión local cambió esa configuración, comprueba que no esté vinculada únicamente a loopback.

1. Conecta la computadora que ejecuta Node y la segunda computadora a una red privada de confianza.
2. Inicia MySQL y la aplicación en la primera computadora. Ejecuta `ipconfig` y localiza la dirección IPv4 de la interfaz activa (no la de un adaptador virtual desconectado).
3. En la segunda computadora abre `http://IP_DEL_SERVIDOR:3000`, reemplazando la IP por la real. Ejemplo ilustrativo: `http://192.168.1.50:3000`.
4. Si Windows Firewall bloquea el acceso, y únicamente en una red privada autorizada, ejecuta PowerShell como administrador en el servidor:

   ```powershell
   New-NetFirewallRule -DisplayName "MyProyectoDevOps LAN" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -Profile Private -RemoteAddress LocalSubnet
   ```

5. Desde el equipo cliente, comprueba el puerto:

   ```powershell
   Test-NetConnection IP_DEL_SERVIDOR -Port 3000
   ```

   Sustituye el marcador por la IP real. Si `TcpTestSucceeded` es falso, verifica el puerto, perfil de red, firewall, escucha del servidor y posible aislamiento entre clientes Wi-Fi.

No es necesario abrir MySQL a la red ni instalar Node en cada computadora cliente. Todas las conexiones a la base las realiza el backend. No habilites puertos en Internet para una demostración local; el login HTTP no cifra el tráfico. Retira la regla cuando ya no sea necesaria:

```powershell
Remove-NetFirewallRule -DisplayName "MyProyectoDevOps LAN"
```

## 8. Manual de uso

| Ruta de pantalla | Operación |
| --- | --- |
| `/login/` | Iniciar sesión. |
| `/dashboard` | Consultar métricas y tareas agrupadas. |
| `/projects` | Crear y administrar proyectos. |
| `/tareas` | Administrar tareas, consultar asignaciones y colaborar. |
| `/responsables` | Asignar, cambiar o quitar responsables. |
| `/estados` | Cambiar el estado de tareas propias. |
| `/notificaciones` | Revisar avisos y marcar como leídos. |

### 8.1 Proyectos y tareas

Inicia sesión, abre Proyectos, crea un proyecto con nombre y descripción, y establece sus fechas y estado si corresponde. En la fila del proyecto, usa el botón **Tareas** para abrir el módulo con el proyecto seleccionado. Crea una tarea indicando título y proyecto; puedes añadir descripción, prioridad, estado, inicio y vencimiento.

Los proyectos y tareas admiten edición y eliminación por su propietario. Elimina únicamente elementos que no necesites: la eliminación de un proyecto puede eliminar en cascada sus tareas y los datos asociados a estas.

### 8.2 Planificación, búsqueda y seguimiento

| Concepto | Valores internos |
| --- | --- |
| Estado de proyecto | `pendiente`, `activo`, `finalizado`. |
| Estado de tarea | `pendiente`, `en_proceso`, `completada` (visible como Finalizada). |
| Prioridad | `baja`, `media`, `alta`. |
| Fechas | `YYYY-MM-DD`; no puede vencer antes del inicio. |

La interfaz de tareas incluye filtros por título, descripción, estado, responsable (también sin asignar), fecha de creación, prioridad y vencimiento. Los filtros textuales normalizan mayúsculas y acentos. La clasificación distingue tareas completadas, sin fecha, vencidas, próximas (hoy y hasta siete días) y al día. Puedes ordenar por fecha de vencimiento o prioridad. La edición de planificación permite cambiar prioridad y fechas sin sustituir los otros datos de la tarea.

### 8.3 Asignaciones y estados

En Responsables, selecciona una tarea propia y un usuario existente. Una tarea puede tener varios responsables, pero no se permite repetir la misma pareja tarea-usuario. Puedes sustituir una asignación o quitarla sin alterar las demás. El módulo Tareas también incluye un diálogo de asignación.

En Estados, selecciona una tarea propia y guarda Pendiente, En proceso o Finalizada. No hay una secuencia obligatoria: se permite volver a un estado anterior. La sección Mis tareas asignadas muestra las tareas en las que participas aunque el proyecto tenga otro propietario.

### 8.4 Comentarios y notificaciones

Abre el diálogo Comentarios desde una tarea accesible. Escribe un texto de hasta 2 000 caracteres. Para mencionar a una cuenta registrada, utiliza `@` seguido de su correo, por ejemplo `@responsable@example.test`. La API permite editar y eliminar comentarios propios, manteniendo la comprobación de acceso a la tarea.

| Tipo de aviso | Cuándo se genera |
| --- | --- |
| `asignacion` | Al asignar un responsable, según la operación de asignación. |
| `cambio_estado` | Cuando se modifica el estado; se notifica a responsables distintos del usuario que hace el cambio. |
| `mencion` | Al publicar un comentario con un correo reconocido, excluyendo al autor. Editar el comentario no vuelve a generar menciones en la implementación revisada. |
| `vencimiento` | Al consultar la bandeja para tareas asignadas e incompletas que vencen mañana, hoy o ya vencieron. |

El recordatorio comprueba si ya existe un aviso de vencimiento para ese usuario y tarea en el día actual. No hay un proceso programado que envíe avisos de manera autónoma, ni un sistema de correo electrónico o push implementado. La consulta devuelve las últimas 100 notificaciones y el contador total de no leídas. Usa la bandeja para marcarlas como leídas.

### 8.5 Dashboard y auditoría

El dashboard combina las tareas propias y asignadas, evitando duplicados por ID. Presenta los totales de proyectos, tareas, pendientes y finalizadas; muestra tareas agrupadas por estado y resúmenes por proyecto. El cálculo y la representación se realizan en el navegador con los datos de la API, no mediante un servicio de métricas de infraestructura.

El historial se consulta mediante `GET /api/actividades`, con hasta 200 registros de la cuenta autenticada. Se registran `INICIO_SESION`, `CREAR_PROYECTO`, `CREAR_TAREA` y `CAMBIAR_ESTADO` (mediante `PATCH /api/tareas/:id/estado`, cuando realmente cambia). El CRUD general de tareas también puede cambiar el estado y notificar, pero no registra esa acción de auditoría en su ruta PUT. El servicio de auditoría registra errores sin revertir operaciones de negocio ya completadas. No equivale a un registro completo de todas las operaciones del sistema.

### 8.6 Escenario de demostración

- Crea dos usuarios: propietario y responsable.
- Con el propietario, crea el proyecto «Entrega DevOps» y una tarea con prioridad alta y fecha próxima.
- Asigna el segundo usuario, cambia el estado a En proceso y publica un comentario con una mención a su correo.
- Inicia sesión con el responsable desde otro perfil del navegador; comprueba Mis tareas asignadas, comentarios y notificaciones.
- Regresa a la cuenta propietaria, finaliza la tarea, recarga y comprueba el dashboard. Consulta el historial mediante la API si necesitas evidencia de auditoría.

Utiliza sesiones de navegador independientes para evitar que una cuenta sustituya a la otra. No emplees datos personales reales en demostraciones ni capturas.

## 9. Modelo de datos

### 9.1 Tablas y relaciones

| Tabla | Clave primaria | Finalidad |
| --- | --- | --- |
| `usuarios` | `id_usuario` | Nombre, correo único, hash, rol y alta. |
| `proyectos` | `id_proyecto` | Proyecto con propietario, fechas y estado. |
| `tareas` | `id_tarea` | Trabajo asociado a un proyecto y a su creador; prioridad y planificación. |
| `responsables` | `id_asignacion` | Relación muchos a muchos entre tareas y usuarios; pareja única. |
| `comentarios` | `id_comentario` | Mensajes de usuarios asociados a tareas. |
| `notificaciones` | `id_notificacion` | Avisos individuales asociados a una tarea y usuario. |
| `actividades` | `id_actividad` | Tabla de historial ligada a tareas; presente en el esquema. |
| `registros_actividad` | `id_registro` | Auditoría activa del backend, admite entidades de usuario, proyecto o tarea. |

```mermaid
erDiagram
    USUARIOS ||--o{ PROYECTOS : posee
    USUARIOS ||--o{ TAREAS : crea
    PROYECTOS ||--o{ TAREAS : contiene
    TAREAS ||--o{ RESPONSABLES : tiene
    USUARIOS ||--o{ RESPONSABLES : recibe
    TAREAS ||--o{ COMENTARIOS : contiene
    USUARIOS ||--o{ COMENTARIOS : escribe
    TAREAS ||--o{ NOTIFICACIONES : origina
    USUARIOS ||--o{ NOTIFICACIONES : recibe
    TAREAS ||--o{ ACTIVIDADES : registra
    USUARIOS ||--o{ ACTIVIDADES : realiza
    USUARIOS ||--o{ REGISTROS_ACTIVIDAD : genera
```

La tabla `actividades` existe en SQL, pero el endpoint actual utiliza `registros_actividad`. Esta última no tiene clave foránea hacia la entidad auditada; conserva referencias históricas por `entidad` e `id_entidad`. Al eliminar proyectos o tareas se aplican las cascadas declaradas; las relaciones con usuarios suelen restringir su eliminación si existen referencias. Revisa el esquema antes de realizar operaciones directas.

### 9.2 Consultas de verificación

```sql
USE myproyectodevops;
SHOW TABLES;
SELECT COUNT(*) AS total_proyectos FROM proyectos;
SELECT estado, COUNT(*) AS total FROM tareas GROUP BY estado;
SELECT tipo, COUNT(*) AS total FROM notificaciones GROUP BY tipo;
```

Estas consultas son ejemplos administrativos de solo lectura. La aplicación limita los datos que devuelve según sesión y permisos; una cuenta MySQL puede tener acceso más amplio que un usuario web.

## 10. Referencia de la API

**URL base local:** `http://localhost:3000`. Para cuerpos JSON, envía `Content-Type: application/json`. Tras autenticarte, conserva la cookie de sesión en las solicitudes sucesivas. `:id` y `:asignacion`/`:comentario` son parámetros, que deben sustituirse por identificadores válidos.

### 10.1 Autenticación

| Método | Ruta | Función |
| --- | --- | --- |
| POST | `/api/auth/login` | Autenticar con `correo` y `password`. |
| GET | `/api/auth/sesion` | Consultar usuario de la sesión actual. |
| POST | `/api/auth/logout` | Destruir sesión y limpiar cookie; 204 en éxito. |

### 10.2 Proyectos

| Método | Ruta | Función |
| --- | --- | --- |
| GET | `/api/proyectos` | Listar proyectos propios. |
| GET | `/api/proyectos/:id` | Consultar proyecto propio. |
| POST | `/api/proyectos` | Crear proyecto; 201 en éxito. |
| PUT | `/api/proyectos/:id` | Actualizar proyecto. |
| DELETE | `/api/proyectos/:id` | Eliminar proyecto. |

Ejemplo de cuerpo POST o PUT:

```json
{
  "nombre": "Entrega DevOps",
  "descripcion": "Proyecto de demostración",
  "estado": "activo",
  "fecha_inicio": "2026-12-08",
  "fecha_fin": "2026-12-31"
}
```

`nombre` es obligatorio (máximo 150 caracteres); los otros campos tienen valores por defecto o son opcionales según validación.

### 10.3 Tareas

| Método | Ruta | Función |
| --- | --- | --- |
| GET | `/api/tareas` | Listar tareas de proyectos propios. |
| GET | `/api/tareas/asignadas` | Listar tareas asignadas a la cuenta. |
| GET | `/api/tareas/:id` | Consultar tarea de proyecto propio. |
| POST | `/api/tareas` | Crear tarea. |
| PUT | `/api/tareas/:id` | Actualizar datos de tarea. |
| PATCH | `/api/tareas/:id/planificacion` | Actualizar prioridad, inicio y vencimiento. |
| PATCH | `/api/tareas/:id/estado` | Actualizar exclusivamente el estado. |
| DELETE | `/api/tareas/:id` | Eliminar tarea propia. |

Ejemplo POST/PUT (sustituye `id_proyecto` por el ID de un proyecto propio):

```json
{
  "titulo": "Preparar documentación",
  "descripcion": "Actualizar README y manual técnico",
  "estado": "pendiente",
  "prioridad": "alta",
  "fecha_inicio": "2026-12-08",
  "fecha_vencimiento": "2026-12-15",
  "id_proyecto": 1
}
```

PATCH de planificación requiere los tres campos: `prioridad`, `fecha_inicio`, `fecha_vencimiento`; utiliza `null` para fechas ausentes. PATCH de estado recibe, por ejemplo, `{"estado":"en_proceso"}`.

### 10.4 Responsables

| Método | Ruta | Función |
| --- | --- | --- |
| GET | `/api/responsables/usuarios` | Listar usuarios disponibles. |
| GET | `/api/responsables/tareas` | Listar tareas que el propietario puede administrar. |
| GET | `/api/responsables/tareas/:id` | Consultar responsables de la tarea. |
| POST | `/api/responsables/tareas/:id` | Crear asignación. |
| PUT | `/api/responsables/tareas/:id/:asignacion` | Sustituir responsable. |
| DELETE | `/api/responsables/tareas/:id/:asignacion` | Quitar asignación. |

POST y PUT esperan `{"id_usuario": 2}` con un ID de usuario existente. Una asignación duplicada devuelve 409.

### 10.5 Comentarios

| Método | Ruta | Función |
| --- | --- | --- |
| GET | `/api/tareas/comentarios/disponibles` | Tareas propias o asignadas con acceso a comentarios. |
| GET | `/api/tareas/:id/comentarios` | Consultar hasta 100 comentarios de la tarea accesible. |
| POST | `/api/tareas/:id/comentarios` | Crear comentario y procesar menciones. |
| PATCH | `/api/tareas/:id/comentarios/:comentario` | Editar comentario propio; 204 en éxito. |
| DELETE | `/api/tareas/:id/comentarios/:comentario` | Eliminar comentario propio; 204 en éxito. |

Ejemplo POST/PATCH: `{"contenido":"Revisa esta tarea @responsable@example.test"}`.

### 10.6 Notificaciones y auditoría

| Método | Ruta | Función |
| --- | --- | --- |
| GET | `/api/notificaciones` | Generar recordatorios aplicables y consultar bandeja/contador. |
| PATCH | `/api/notificaciones/:id/leida` | Marcar notificación propia como leída. |
| GET | `/api/actividades` | Consultar historial personal de auditoría. |

### 10.7 Códigos HTTP

| Código | Interpretación habitual |
| --- | --- |
| 200 | Consulta o actualización exitosa. |
| 201 | Recurso creado. |
| 204 | Operación exitosa sin cuerpo. |
| 302 | Redirección de página hacia `/login/`. |
| 400 | Datos o identificadores inválidos. |
| 401 | Credenciales inválidas o sesión ausente. |
| 404 | Recurso inexistente o no accesible por reglas de propietario/autor. |
| 409 | Conflicto de asignación o referencia, según la operación. |
| 500 | Fallo interno. |
| 503 | Tablas de notificaciones faltantes, en las rutas que lo detectan. |

### 10.8 Ejemplo reproducible desde PowerShell

Con el servidor activo, usa una cuenta de desarrollo. `Get-Credential` pide la contraseña sin dejarla escrita como literal del comando; utiliza una terminal privada. El ejemplo transforma temporalmente la credencial para el cuerpo JSON.

```powershell
$base = 'http://localhost:3000'
$cred = Get-Credential -UserName 'usuario@example.test' -Message 'Cuenta local de MyProyectoDevOps'
$login = @{
    correo = $cred.UserName
    password = $cred.GetNetworkCredential().Password
} | ConvertTo-Json

Invoke-RestMethod -Uri "$base/api/auth/login" -Method Post `
    -ContentType 'application/json' -Body $login -SessionVariable sesion
Remove-Variable login, cred

Invoke-RestMethod -Uri "$base/api/proyectos" -WebSession $sesion

$nuevo = @{ nombre = 'Proyecto API'; descripcion = 'Prueba local' } | ConvertTo-Json
$proyecto = Invoke-RestMethod -Uri "$base/api/proyectos" -Method Post `
    -ContentType 'application/json' -Body $nuevo -WebSession $sesion
$proyecto

Invoke-RestMethod -Uri "$base/api/actividades" -WebSession $sesion
Invoke-RestMethod -Uri "$base/api/auth/logout" -Method Post -WebSession $sesion
```

Este ejemplo crea un proyecto real en la base de desarrollo; elimínalo desde la interfaz si solo era de prueba. No incluyas cookies ni credenciales en evidencias.

## 11. Pruebas y validación

### 11.1 Pruebas automatizadas

```powershell
npm test
npm test -- tests/server.test.js
npm test -- tests/projects.test.js
```

El script ejecuta `jest --runInBand`. La revisión incluye diez archivos de pruebas ordinarias; el registro de ejecución de referencia reportó 126 casos. El número puede cambiar cuando se añadan pruebas.

| Suite | Cobertura funcional |
| --- | --- |
| `server.test.js` | Comportamiento de la ruta principal (requiere alinear las expectativas antiguas con el login actual). |
| `estructura.test.js` | Existencia de directorios principales. |
| `login.test.js` | Autenticación, errores, sesión y cierre. |
| `projects.test.js` | CRUD, permisos, validaciones y páginas protegidas. |
| `tasks.test.js` | CRUD, asignadas, planificación y reglas de acceso. |
| `task-filters.test.js` | Búsqueda, filtros, vencimientos y ordenación. |
| `responsables.test.js` | Asignaciones, cambios, eliminación, duplicados y permisos. |
| `estados.test.js` | Cambios de estado y validaciones. |
| `notifications.test.js` | Avisos, comentarios/menciones y lectura, según casos definidos. |
| `dashboard.test.js` | Indicadores, combinación de tareas y acceso al dashboard. |

Las pruebas de rutas usan Supertest y, cuando necesitan datos de negocio, simulan el acceso a MySQL. Las pruebas no sustituyen una prueba de conexión ni una revisión manual de la interfaz.

**Estado de validación:** no se certifica que todas las suites estén aprobadas en la versión actual. El código revisado tiene pruebas antiguas de `/` que esperan 200 y JSON, aunque `app.js` redirige con 302 a `/login/`. El registro de CI compartido también mostró diferencias entre `/login` y `/login/`. El objetivo tras aplicar el correctivo correspondiente y ejecutar de nuevo es 10 suites y 126 casos aprobados, siempre que no se hayan agregado o cambiado pruebas. Esta actualización documental no modifica dichas pruebas ni el servidor.

### 11.2 Integración con MySQL real

Los scripts `tests/integration/comentarios.mysql.js` y `tests/integration/responsables.mysql.js` no forman parte de `npm test`. Se ejecutan de manera independiente y requieren acceso a una instancia MySQL, una cuenta con permiso para crear el esquema y una base **exclusiva de pruebas cuyo nombre termine en `_test`**. Los scripts adaptan el nombre dentro de `schema.sql` y crean datos de prueba.

Ejemplo en una terminal PowerShell independiente. Ajusta host, puerto y usuario; pide la contraseña local de la instancia de pruebas y no uses la de producción:

```powershell
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = '3306'
$env:DB_USER = 'root'
$cred = Get-Credential -UserName $env:DB_USER -Message 'MySQL de pruebas'
$env:DB_PASSWORD = $cred.GetNetworkCredential().Password
Remove-Variable cred

$env:DB_NAME = 'comentarios_devops_test'
node tests/integration/comentarios.mysql.js

$env:DB_NAME = 'responsables_devops_test'
node tests/integration/responsables.mysql.js

Remove-Item Env:DB_HOST, Env:DB_PORT, Env:DB_USER, Env:DB_PASSWORD, Env:DB_NAME
```

Ejecuta en un entorno no productivo y con `NODE_ENV` distinto de `production` para que Supertest pueda utilizar la sesión HTTP. Revisa los resultados y limpia únicamente los esquemas exclusivos de prueba si corresponde. Los scripts intentan eliminar datos creados; la prueba de responsables revisada puede fallar al limpiar usuarios que tengan registros de auditoría por la clave foránea `ON DELETE RESTRICT`. Es una limitación detectada por inspección: no se ha corregido ni ejecutado aquí. La prueba de comentarios sí contempla la eliminación previa de esos registros. No desactives las claves foráneas ni utilices una base real compartida para resolverlo.

### 11.3 Pruebas manuales de aceptación

| Caso | Resultado esperado |
| --- | --- |
| Abrir la raíz sin sesión | Redirección y carga del formulario. |
| Ingresar contraseña incorrecta | Mensaje de error; no se inicia sesión. |
| Ingresar contraseña correcta | Sesión creada y acceso al dashboard. |
| Crear, editar y recargar un proyecto y una tarea | Los datos persisten en MySQL. |
| Asignar dos responsables y repetir uno | Las dos asignaciones distintas persisten; el duplicado se rechaza. |
| Abrir una tarea asignada con otra cuenta | Puede consultarla y comentar; no administrar el proyecto ajeno. |
| Cambiar estado y consultar avisos | Se actualiza el estado y aparecen avisos para destinatarios aplicables. |
| Comentar mencionando otro correo registrado | El destinatario recibe el aviso de mención. |
| Marcar un aviso como leído | El contador se actualiza. |
| Cerrar sesión y abrir una ruta protegida | La sesión queda invalidada y se redirige al login. |

## 12. Control de versiones e integración continua

### 12.1 Flujo de colaboración

La estrategia descrita por el proyecto es Git Flow simplificado: `main` como rama de referencia estable, `develop` para integración y ramas `feature/*` para funcionalidades. Se propone asociar los cambios a issues, solicitar revisión mediante Pull Requests y conservar el historial de cambios. No se verificaron reglas de protección del repositorio remoto.

```mermaid
flowchart LR
    D[develop] --> F[feature / corrección]
    F --> P[Pull Request]
    P --> C[GitHub Actions: pruebas]
    C -->|Aprobadas y revisión autorizada| I[Integrar a develop]
    C -->|Fallidas| F
    I --> M[main: liberación coordinada]
```

```powershell
git status
git switch develop
git pull origin develop
git switch -c feature/mi-funcionalidad
# Editar archivos y validar
npm test
git add <archivos-modificados>
git commit -m "feat: describir funcionalidad"
git push -u origin feature/mi-funcionalidad
```

Sustituye `<archivos-modificados>` por los nombres reales. Abre el Pull Request hacia `develop`, describe el cambio y adjunta evidencias sin información sensible. La integración se realiza después de la revisión correspondiente.

### 12.2 Pipeline existente

Archivo [`pruebas.yml`](../.github/workflows/pruebas.yml), nombre **Pruebas del proyecto**.

| Configuración | Valor observado |
| --- | --- |
| Eventos | `pull_request` y `push` a `develop`. |
| Runner | `ubuntu-latest`. |
| Permisos | `contents: read`. |
| Checkout | `actions/checkout@v4`. |
| Node.js | `actions/setup-node@v4`, versión 24. |
| Dependencias | `npm ci`. |
| Pruebas | `npm test`. |

El pipeline comprueba los cambios automáticamente en los eventos indicados. Un fallo de Jest produce código de salida distinto de cero y marca la ejecución como fallida. No inicia MySQL, no publica artefactos de la aplicación y no despliega un servicio.

Para verificarlo en GitHub, abre la pestaña **Actions**, selecciona el workflow y revisa el paso **Run npm test**. Comprueba el commit y la rama de la ejecución; los cambios que solo existen en tu computadora no se ejecutan en CI. Una repetición de la ejecución antigua no incorpora cambios de un commit nuevo.

### 12.3 Alcance de CI/CD

La integración continua de pruebas está implementada. El README anterior mencionaba Render, Prometheus, Grafana, Loki y OpenTelemetry, pero no se encontraron configuraciones de estas herramientas en los archivos revisados. Tampoco se incluyen Dockerfile, Compose, workflow de releases o despliegue. No se documentan como servicios activos. Para extender el proyecto con CD sería necesario definir un destino, empaquetado reproducible, gestión de secretos, migraciones, HTTPS, comprobaciones de salud y estrategia de reversión, y probar el resultado en dicho entorno.

## 13. Seguridad, mantenimiento y despliegue

### 13.1 Medidas implementadas

- Contraseñas verificadas con bcrypt; no se incluye el hash en la sesión ni en la respuesta de login.
- Regeneración de sesión al autenticar, cookie `httpOnly`, `sameSite: lax`, duración de una hora y `secure` cuando `NODE_ENV=production`.
- Consultas parametrizadas, validación de identificadores y entradas, reglas de acceso por propietario/asignado/autor.
- Exclusión de `.env` y `node_modules/` mediante `.gitignore`.

### 13.2 Limitaciones y recomendaciones antes de producción

| Aspecto | Estado actual / acción recomendada |
| --- | --- |
| Sesiones | Se utiliza el almacenamiento en memoria predeterminado. Implementar un almacén persistente/compartido y un secreto estable. |
| HTTPS | Configurar TLS y, si se usa proxy inverso, revisar `trust proxy` y cookies seguras; el código revisado no configura ese proxy. |
| Recursos estáticos | `/login` y `/assets` montan la carpeta frontend completa, por lo que algunos HTML pueden ser accesibles directamente aunque las rutas nominales estén protegidas. Las API mantienen sus comprobaciones de sesión; separar recursos públicos y vistas protegidas antes de publicar. |
| Credenciales | Usar una cuenta de MySQL dedicada con permisos mínimos y gestionar secretos fuera de Git. Rotar credenciales que hayan sido compartidas accidentalmente. |
| Protección adicional | Evaluar limitación de intentos de login, protección CSRF, cabeceras de seguridad y revisión de dependencias. No asumir que están implementadas. |
| Auditoría y consistencia | Ampliar cobertura de acciones; revisar transacciones cuando cambios de negocio y avisos deban ser atómicos. |
| Monitoreo | Implementar health checks, métricas, logs y alertas; el dashboard funcional no es monitoreo del servidor. |
| Disponibilidad | Configurar gestión del proceso, respaldos comprobados, recuperación y estrategia de actualizaciones. |

Estas son recomendaciones técnicas y hallazgos de revisión de código, no una auditoría de seguridad exhaustiva ni cambios efectuados por este manual. El entorno local de desarrollo no debe exponerse a Internet sin revisar estos aspectos.

### 13.3 Respaldo y restauración

Para respaldar una base local con una cuenta autorizada, utiliza `mysqldump` y guarda el archivo fuera del repositorio. En PowerShell o CMD, `--result-file` evita problemas de codificación de la redirección de PowerShell:

```powershell
mysqldump -u root -p --single-transaction --result-file=backup_devops.sql myproyectodevops
```

El respaldo puede contener datos personales y hashes; protégelo, no lo subas a Git. Para restaurar, utiliza Workbench o el cliente MySQL con `SOURCE` sobre una base de recuperación preparada. Comprueba el destino y el contenido del respaldo antes de importarlo: puede incluir instrucciones que reemplazan tablas. Valida la restauración en una instancia separada antes de usarla para recuperar datos reales.

### 13.4 Actualización del proyecto

Comprueba `git status` y respalda la base antes de actualizar. Descarga la rama correspondiente, ejecuta `npm ci`, revisa las migraciones SQL nuevas, ejecuta las pruebas y reinicia el proceso Node. No sobreescribas `.env` ni utilices datos de producción para pruebas destructivas. Ante una regresión, coordina la reversión de código y de datos con el equipo.

## 14. Solución de problemas

| Síntoma | Diagnóstico o solución |
| --- | --- |
| `node` o `npm` no se reconoce | Instala Node.js, abre una terminal nueva y revisa PATH. |
| `npm.ps1 cannot be loaded` | Usa `npm.cmd ci`, `npm.cmd test` o `npm.cmd start`. |
| `Cannot find module` / error de binario nativo | Ejecuta `npm ci` en la raíz del proyecto; no reutilices `node_modules` de otro sistema operativo. |
| `npm ci` indica lockfile inconsistente | Comprueba que `package.json` y `package-lock.json` sean del mismo commit. Si cambias dependencias intencionalmente, regenera y revisa el lockfile. |
| `ECONNREFUSED` al conectar con MySQL | Verifica servicio iniciado, host, puerto y conectividad. |
| `Access denied for user` | Revisa usuario, contraseña, permisos y host autorizado en MySQL. |
| `Unknown database` | Ejecuta `schema.sql` en la instancia correcta y verifica `DB_NAME`. |
| `ER_NO_SUCH_TABLE` o aviso de tablas faltantes | Comprueba el esquema y ejecuta la migración pertinente tras respaldar. |
| `EADDRINUSE` | Otro proceso utiliza el puerto HTTP. Cierra el proceso identificado o cambia `PORT`. |
| Login siempre incorrecto | Confirma que exista el correo y que `password_hash` sea un hash bcrypt de la contraseña utilizada. |
| Login correcto pero sesión se pierde | Comprueba cookies, host utilizado y `NODE_ENV`; no uses cookie `secure` sobre HTTP local. Las sesiones en memoria se pierden al reiniciar. |
| La aplicación carga en el servidor pero no en otra PC | Comprueba IP, puerto, perfil del firewall, red compartida y dirección de escucha. |
| Prueba espera 200 en `/` pero recibe 302 | El contrato de la raíz es redirigir a `/login/`; adapta las pruebas antiguas. |
| `Expected /login/, Received /login` | Estandariza el destino canónico de redirección en el código y comprueba el commit realmente probado en CI. |
| Mensaje `injected env ...` de dotenv | Mensaje informativo; `quiet: true` en la configuración lo silencia sin cambiar la conexión. No explica por sí mismo una aserción fallida. |

### 14.1 Diagnóstico específico de GitHub Actions

El fallo observado en el historial de trabajo incluye pruebas desactualizadas de la ruta principal y aserciones de `Location` que comparan la cadena completa. Una redirección a `/login` no es idéntica a `/login/` para Supertest. Mantén la segunda como URL canónica y no elimines las comprobaciones de autenticación para aprobar CI.

Prueba de contrato propuesta para `tests/server.test.js` (aplicar como cambio de código aparte si tu repositorio todavía contiene las pruebas antiguas):

```javascript
const request = require('supertest');
const app = require('../app');

describe('Pruebas del servidor Backend', () => {
    test('La raíz redirige al inicio de sesión', async () => {
        const res = await request(app).get('/');
        expect(res.statusCode).toBe(302);
        expect(res.headers.location).toBe('/login/');
    });

    test('El login carga después de la redirección', async () => {
        const res = await request(app).get('/').redirects(1);
        expect(res.statusCode).toBe(200);
        expect(res.headers['content-type']).toMatch(/text\/html/);
        expect(res.text).toContain('<title>Iniciar sesión | MyProyectoDevOps</title>');
    });
});
```

Ejecuta `npm ci` y `npm test`, revisa `git diff` y sube los archivos corregidos al mismo branch del Pull Request o a la rama prevista por el workflow. Consulta la nueva ejecución en Actions. No se requiere eliminar pruebas ni cambiar el workflow solo para corregir esta discrepancia.

## 15. Lista de comprobación y documentación complementaria

Antes de entregar o demostrar el proyecto:

- [ ] Node.js 24, npm, Git y MySQL instalados.
- [ ] Dependencias instaladas mediante `npm ci`.
- [ ] Base de datos creada con ocho tablas y migraciones necesarias aplicadas.
- [ ] `.env` local configurado y excluido del repositorio.
- [ ] Cuenta de desarrollo creada con contraseña bcrypt.
- [ ] `node database/verify.js` exitoso.
- [ ] `npm test` exitoso en el commit que se entrega.
- [ ] `npm start` operativo y login verificado.
- [ ] Proyectos, tareas, responsables, comentarios, estados, avisos y dashboard verificados.
- [ ] Acceso LAN probado, solo si forma parte de la demostración.
- [ ] GitHub Actions ejecutado y resultado comprobado en el commit correcto.
- [ ] Capturas sin contraseñas, hashes, cookies ni datos privados.

Documentación complementaria del repositorio:

| Archivo | Propósito |
| --- | --- |
| [README](../README.md) | Presentación general e inicio rápido. |
| [Instalacion_Base_Datos.md](Instalacion_Base_Datos.md) | Guía previa de instalación de MySQL. |
| [API_Proyectos.md](API_Proyectos.md) | Referencia del módulo proyectos. |
| [Responsables.md](Responsables.md) | Asignaciones y pruebas de integración. |
| [Cambio_Estado.md](Cambio_Estado.md) | Estados de tareas y validación. |
| [LICENSE](../LICENSE) | Licencia MIT. |

**Mantenimiento del manual:** actualizar los comandos, rutas, dependencias y alcance de DevOps cada vez que cambie su implementación. En caso de discrepancia con documentos anteriores, revisar el código y el esquema de la rama utilizada. La evidencia de ejecución debe corresponder al commit entregado.
