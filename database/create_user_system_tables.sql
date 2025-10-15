-- ===================================================================
-- SCRIPT DE CREACIÓN DEL SISTEMA DE REGISTRO DE USUARIOS
-- Basado en los diagramas UML y modelo Entidad-Relación
-- Base de datos: reservas_horas_abogados
-- ===================================================================

USE reservas_horas_abogados;

-- ===================================================================
-- 1. TABLA CLIENTES
-- Entidad principal que almacena información básica del cliente
-- ===================================================================
CREATE TABLE IF NOT EXISTS clientes (
    cliente_id INT PRIMARY KEY AUTO_INCREMENT,
    rut VARCHAR(12) NOT NULL UNIQUE COMMENT 'RUT chileno formato: 12345678-9',
    nombre VARCHAR(100) NOT NULL COMMENT 'Nombre completo del cliente',
    email VARCHAR(150) NOT NULL UNIQUE COMMENT 'Correo electrónico único',
    telefono VARCHAR(15) COMMENT 'Teléfono de contacto',
    direccion TEXT COMMENT 'Dirección del cliente',
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Fecha de registro en el sistema',
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Índices para optimización
    INDEX idx_rut (rut),
    INDEX idx_email (email),
    INDEX idx_fecha_registro (fecha_registro)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci 
COMMENT='Tabla principal de clientes del estudio jurídico';

-- ===================================================================
-- 2. TABLA USUARIOS
-- Credenciales y datos de acceso al sistema
-- ===================================================================
CREATE TABLE IF NOT EXISTS usuarios (
    usuario_id INT PRIMARY KEY AUTO_INCREMENT,
    cliente_id INT NOT NULL COMMENT 'Referencia al cliente',
    username VARCHAR(50) NOT NULL UNIQUE COMMENT 'Nombre de usuario único',
    password_hash VARCHAR(255) NOT NULL COMMENT 'Contraseña encriptada con bcrypt',
    estado ENUM('ACTIVO', 'INACTIVO', 'BLOQUEADO') DEFAULT 'ACTIVO' COMMENT 'Estado del usuario',
    intentos_fallidos INT DEFAULT 0 COMMENT 'Contador de intentos de login fallidos',
    fecha_ultimo_acceso TIMESTAMP NULL COMMENT 'Última vez que accedió al sistema',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Relación con clientes
    FOREIGN KEY (cliente_id) REFERENCES clientes(cliente_id) ON DELETE CASCADE ON UPDATE CASCADE,
    
    -- Índices
    INDEX idx_username (username),
    INDEX idx_cliente_id (cliente_id),
    INDEX idx_estado (estado),
    INDEX idx_ultimo_acceso (fecha_ultimo_acceso)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci 
COMMENT='Credenciales de acceso de los usuarios';

-- ===================================================================
-- 3. TABLA PERFILES
-- Configuración y permisos de cada usuario
-- ===================================================================
CREATE TABLE IF NOT EXISTS perfiles (
    perfil_id INT PRIMARY KEY AUTO_INCREMENT,
    usuario_id INT NOT NULL COMMENT 'Referencia al usuario',
    tipo_perfil ENUM('CLIENTE_BASICO', 'CLIENTE_PREMIUM', 'CLIENTE_VIP') DEFAULT 'CLIENTE_BASICO' COMMENT 'Tipo de perfil del cliente',
    permisos JSON COMMENT 'Permisos específicos del usuario en formato JSON',
    preferencias JSON COMMENT 'Configuraciones personales del usuario',
    foto_perfil VARCHAR(255) COMMENT 'URL o path de la foto de perfil',
    biografia TEXT COMMENT 'Descripción o biografía del cliente',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Relación con usuarios (1:1)
    FOREIGN KEY (usuario_id) REFERENCES usuarios(usuario_id) ON DELETE CASCADE ON UPDATE CASCADE,
    UNIQUE KEY uk_usuario_perfil (usuario_id),
    
    -- Índices
    INDEX idx_tipo_perfil (tipo_perfil)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci 
COMMENT='Perfiles y configuración de usuarios';

-- ===================================================================
-- 4. TABLA SESIONES_USUARIO
-- Control de sesiones activas de los usuarios
-- ===================================================================
CREATE TABLE IF NOT EXISTS sesiones_usuario (
    sesion_id INT PRIMARY KEY AUTO_INCREMENT,
    usuario_id INT NOT NULL COMMENT 'Referencia al usuario',
    token_sesion VARCHAR(255) NOT NULL UNIQUE COMMENT 'Token único de la sesión',
    ip_address VARCHAR(45) COMMENT 'Dirección IP del usuario',
    user_agent TEXT COMMENT 'Información del navegador/dispositivo',
    fecha_inicio TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Inicio de la sesión',
    fecha_fin TIMESTAMP NULL COMMENT 'Fin de la sesión (NULL = activa)',
    activa BOOLEAN DEFAULT TRUE COMMENT 'Indica si la sesión está activa',
    
    -- Relación con usuarios (1:N)
    FOREIGN KEY (usuario_id) REFERENCES usuarios(usuario_id) ON DELETE CASCADE ON UPDATE CASCADE,
    
    -- Índices
    INDEX idx_usuario_id (usuario_id),
    INDEX idx_token_sesion (token_sesion),
    INDEX idx_activa (activa),
    INDEX idx_fecha_inicio (fecha_inicio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci 
COMMENT='Control de sesiones de usuarios';

-- ===================================================================
-- 5. TABLA AUDITORIA_USUARIO
-- Registro de todas las acciones realizadas por los usuarios
-- ===================================================================
CREATE TABLE IF NOT EXISTS auditoria_usuario (
    auditoria_id INT PRIMARY KEY AUTO_INCREMENT,
    usuario_id INT NOT NULL COMMENT 'Referencia al usuario que realizó la acción',
    accion ENUM('REGISTRO', 'LOGIN', 'LOGOUT', 'ACTUALIZAR_PERFIL', 'VER_PERFIL', 'CAMBIAR_PASSWORD', 'RESET_PASSWORD') NOT NULL COMMENT 'Tipo de acción realizada',
    descripcion TEXT COMMENT 'Descripción detallada de la acción',
    datos_anteriores JSON COMMENT 'Datos antes del cambio (para actualizaciones)',
    datos_nuevos JSON COMMENT 'Datos después del cambio',
    ip_address VARCHAR(45) COMMENT 'Dirección IP desde donde se realizó la acción',
    user_agent TEXT COMMENT 'Información del navegador/dispositivo',
    resultado ENUM('EXITO', 'ERROR', 'ADVERTENCIA') DEFAULT 'EXITO' COMMENT 'Resultado de la acción',
    fecha_accion TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Timestamp de la acción',
    
    -- Relación con usuarios (1:N)
    FOREIGN KEY (usuario_id) REFERENCES usuarios(usuario_id) ON DELETE CASCADE ON UPDATE CASCADE,
    
    -- Índices para consultas rápidas
    INDEX idx_usuario_id (usuario_id),
    INDEX idx_accion (accion),
    INDEX idx_fecha_accion (fecha_accion),
    INDEX idx_resultado (resultado),
    INDEX idx_usuario_fecha (usuario_id, fecha_accion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci 
COMMENT='Auditoría de acciones de usuarios del sistema';

-- ===================================================================
-- 6. TABLA TOKENS_RECUPERACION
-- Tokens para recuperación de contraseñas
-- ===================================================================
CREATE TABLE IF NOT EXISTS tokens_recuperacion (
    token_id INT PRIMARY KEY AUTO_INCREMENT,
    usuario_id INT NOT NULL COMMENT 'Referencia al usuario',
    token VARCHAR(255) NOT NULL UNIQUE COMMENT 'Token único para recuperación',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Fecha de creación del token',
    fecha_expiracion TIMESTAMP NOT NULL COMMENT 'Fecha de expiración del token',
    usado BOOLEAN DEFAULT FALSE COMMENT 'Indica si el token ya fue utilizado',
    ip_solicitud VARCHAR(45) COMMENT 'IP desde donde se solicitó',
    
    -- Relación con usuarios
    FOREIGN KEY (usuario_id) REFERENCES usuarios(usuario_id) ON DELETE CASCADE ON UPDATE CASCADE,
    
    -- Índices
    INDEX idx_token (token),
    INDEX idx_usuario_id (usuario_id),
    INDEX idx_expiracion (fecha_expiracion),
    INDEX idx_usado (usado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci 
COMMENT='Tokens para recuperación de contraseñas';

-- ===================================================================
-- DATOS INICIALES Y CONFIGURACIÓN
-- ===================================================================

-- Los datos iniciales se crearán cuando se registre el primer usuario

-- ===================================================================
-- VISTAS ÚTILES PARA EL SISTEMA
-- ===================================================================

-- Vista completa de clientes con información de usuario
CREATE OR REPLACE VIEW vista_clientes_completa AS
SELECT 
    c.cliente_id,
    c.rut,
    c.nombre,
    c.email,
    c.telefono,
    c.direccion,
    c.fecha_registro as fecha_registro_cliente,
    u.usuario_id,
    u.username,
    u.estado as estado_usuario,
    u.fecha_ultimo_acceso,
    p.tipo_perfil,
    p.permisos,
    p.foto_perfil
FROM clientes c
LEFT JOIN usuarios u ON c.cliente_id = u.cliente_id
LEFT JOIN perfiles p ON u.usuario_id = p.usuario_id;

-- Vista de sesiones activas
CREATE OR REPLACE VIEW vista_sesiones_activas AS
SELECT 
    s.sesion_id,
    s.usuario_id,
    u.username,
    c.nombre,
    c.email,
    s.ip_address,
    s.fecha_inicio,
    TIMESTAMPDIFF(MINUTE, s.fecha_inicio, NOW()) as minutos_activa
FROM sesiones_usuario s
JOIN usuarios u ON s.usuario_id = u.usuario_id
JOIN clientes c ON u.cliente_id = c.cliente_id
WHERE s.activa = TRUE
ORDER BY s.fecha_inicio DESC;

-- Vista de auditoría con información del usuario
CREATE OR REPLACE VIEW vista_auditoria_completa AS
SELECT 
    a.auditoria_id,
    a.usuario_id,
    u.username,
    c.nombre,
    c.email,
    a.accion,
    a.descripcion,
    a.resultado,
    a.ip_address,
    a.fecha_accion
FROM auditoria_usuario a
JOIN usuarios u ON a.usuario_id = u.usuario_id
JOIN clientes c ON u.cliente_id = c.cliente_id
ORDER BY a.fecha_accion DESC;

-- ===================================================================
-- PROCEDIMIENTOS ALMACENADOS ÚTILES
-- ===================================================================

-- Procedimiento para crear un nuevo cliente con usuario
DELIMITER //
CREATE PROCEDURE CrearClienteCompleto(
    IN p_rut VARCHAR(12),
    IN p_nombre VARCHAR(100),
    IN p_email VARCHAR(150),
    IN p_telefono VARCHAR(15),
    IN p_username VARCHAR(50),
    IN p_password_hash VARCHAR(255),
    OUT p_cliente_id INT,
    OUT p_usuario_id INT
)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Crear cliente
    INSERT INTO clientes (rut, nombre, email, telefono) 
    VALUES (p_rut, p_nombre, p_email, p_telefono);
    SET p_cliente_id = LAST_INSERT_ID();
    
    -- Crear usuario
    INSERT INTO usuarios (cliente_id, username, password_hash) 
    VALUES (p_cliente_id, p_username, p_password_hash);
    SET p_usuario_id = LAST_INSERT_ID();
    
    -- Crear perfil básico
    INSERT INTO perfiles (usuario_id, tipo_perfil, permisos, preferencias) 
    VALUES (p_usuario_id, 'CLIENTE_BASICO',
            '{"ver_perfil": true, "editar_perfil": true, "solicitar_citas": true, "ver_historial": false}',
            '{"tema": "claro", "notificaciones": true, "idioma": "es"}');
    
    -- Registrar en auditoría
    INSERT INTO auditoria_usuario (usuario_id, accion, descripcion, ip_address) 
    VALUES (p_usuario_id, 'REGISTRO', 'Cliente registrado en el sistema', '127.0.0.1');
    
    COMMIT;
END //
DELIMITER ;

-- ===================================================================
-- TRIGGERS PARA AUDITORÍA AUTOMÁTICA
-- ===================================================================

-- Trigger para auditar cambios en usuarios
DELIMITER //
CREATE TRIGGER tr_usuarios_update 
AFTER UPDATE ON usuarios 
FOR EACH ROW
BEGIN
    INSERT INTO auditoria_usuario (
        usuario_id, 
        accion, 
        descripcion, 
        datos_anteriores, 
        datos_nuevos,
        resultado
    ) VALUES (
        NEW.usuario_id,
        'ACTUALIZAR_PERFIL',
        'Información de usuario actualizada',
        JSON_OBJECT('estado', OLD.estado, 'username', OLD.username),
        JSON_OBJECT('estado', NEW.estado, 'username', NEW.username),
        'EXITO'
    );
END //
DELIMITER ;

-- ===================================================================
-- ÍNDICES ADICIONALES PARA OPTIMIZACIÓN
-- ===================================================================

-- Índices compuestos para consultas frecuentes
CREATE INDEX idx_usuarios_cliente_estado ON usuarios(cliente_id, estado);
CREATE INDEX idx_sesiones_usuario_activa ON sesiones_usuario(usuario_id, activa);
CREATE INDEX idx_auditoria_usuario_accion_fecha ON auditoria_usuario(usuario_id, accion, fecha_accion);

-- ===================================================================
-- SCRIPT COMPLETADO
-- ===================================================================
SELECT 'Sistema de registro de usuarios creado exitosamente' as mensaje;
SELECT 'Tablas creadas: clientes, usuarios, perfiles, sesiones_usuario, auditoria_usuario, tokens_recuperacion' as detalle;