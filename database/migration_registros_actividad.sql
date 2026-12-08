USE myproyectodevops;

CREATE TABLE IF NOT EXISTS registros_actividad (
    id_registro INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    accion VARCHAR(50) NOT NULL,
    entidad VARCHAR(30) NULL,
    id_entidad INT NULL,
    descripcion TEXT NOT NULL,
    estado_anterior VARCHAR(30) NULL,
    estado_nuevo VARCHAR(30) NULL,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_registros_usuario_fecha (id_usuario, fecha_registro),
    INDEX idx_registros_entidad (entidad, id_entidad),
    CONSTRAINT fk_registros_actividad_usuarios
        FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;
