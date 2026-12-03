USE myproyectodevops;

CREATE TABLE IF NOT EXISTS comentarios (
    id_comentario INT AUTO_INCREMENT PRIMARY KEY,
    id_tarea INT NOT NULL,
    id_usuario INT NOT NULL,
    contenido TEXT NOT NULL,
    fecha_comentario TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_comentarios_tarea_fecha (id_tarea, fecha_comentario),
    CONSTRAINT fk_comentarios_tareas
        FOREIGN KEY (id_tarea)
        REFERENCES tareas(id_tarea)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_comentarios_usuarios
        FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notificaciones (
    id_notificacion INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_tarea INT NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    contenido TEXT NOT NULL,
    leida TINYINT(1) NOT NULL DEFAULT 0,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notificaciones_usuario_leida_fecha
        (id_usuario, leida, fecha_creacion),
    CONSTRAINT fk_notificaciones_usuarios
        FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id_usuario)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_notificaciones_tareas
        FOREIGN KEY (id_tarea)
        REFERENCES tareas(id_tarea)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;
