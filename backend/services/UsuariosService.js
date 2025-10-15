/**
 * SERVICIO DE USUARIOS
 * Maneja todas las operaciones de base de datos para el sistema de usuarios
 * Basado en el modelo entidad-relación definido en los diagramas UML
 */

const mysql = require('mysql2/promise');

class UsuariosService {
    constructor() {
        // Usar la misma configuración de base de datos que el sistema de reservas
        this.dbConfig = {
            host: process.env.DB_HOST || '192.168.1.111',
            port: process.env.DB_PORT || 3306,
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || 'Vickytubygena7@',
            database: process.env.DB_NAME || 'reservas_horas_abogados',
            charset: 'utf8mb4',
            timezone: '+00:00',
            acquireTimeout: parseInt(process.env.DB_TIMEOUT) || 60000,
            timeout: parseInt(process.env.DB_TIMEOUT) || 60000,
            reconnect: true,
            ssl: {
                rejectUnauthorized: false
            }
        };
    }

    // =================================================================
    // CONEXIÓN A BASE DE DATOS
    // =================================================================

    async getConnection() {
        try {
            const connection = await mysql.createConnection(this.dbConfig);
            return connection;
        } catch (error) {
            console.error('Error conectando a la base de datos:', error);
            throw new Error('Error de conexión a la base de datos');
        }
    }

    // =================================================================
    // OPERACIONES DE CLIENTE
    // =================================================================

    /**
     * Crea un nuevo cliente
     */
    async crearCliente(datosCliente, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const { rut, nombre, email, telefono, direccion } = datosCliente;
            
            const [result] = await conn.execute(
                `INSERT INTO clientes (rut, nombre, email, telefono, direccion, fecha_registro)
                 VALUES (?, ?, ?, ?, ?, NOW())`,
                [rut, nombre, email, telefono, direccion]
            );

            return result.insertId;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Actualiza los datos de un cliente
     */
    async actualizarCliente(clienteId, datosCliente, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const campos = [];
            const valores = [];

            if (datosCliente.nombre !== undefined) {
                campos.push('nombre = ?');
                valores.push(datosCliente.nombre);
            }
            if (datosCliente.email !== undefined) {
                campos.push('email = ?');
                valores.push(datosCliente.email);
            }
            if (datosCliente.telefono !== undefined) {
                campos.push('telefono = ?');
                valores.push(datosCliente.telefono);
            }
            if (datosCliente.direccion !== undefined) {
                campos.push('direccion = ?');
                valores.push(datosCliente.direccion);
            }

            if (campos.length === 0) return;

            campos.push('fecha_actualizacion = NOW()');
            valores.push(clienteId);

            const query = `UPDATE clientes SET ${campos.join(', ')} WHERE cliente_id = ?`;
            
            await conn.execute(query, valores);
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Verifica si un RUT ya existe
     */
    async verificarRUTExiste(rut, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const [rows] = await conn.execute(
                'SELECT COUNT(*) as count FROM clientes WHERE rut = ?',
                [rut]
            );
            
            return rows[0].count > 0;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Verifica si un email ya existe
     */
    async verificarEmailExiste(email, connection = null, excludeUserId = null) {
        const conn = connection || await this.getConnection();
        
        try {
            let query = 'SELECT COUNT(*) as count FROM clientes WHERE email = ?';
            let params = [email];

            if (excludeUserId) {
                query += ' AND cliente_id != (SELECT cliente_id FROM usuarios WHERE usuario_id = ?)';
                params.push(excludeUserId);
            }

            const [rows] = await conn.execute(query, params);
            
            return rows[0].count > 0;
        } finally {
            if (!connection) conn.end();
        }
    }

    // =================================================================
    // OPERACIONES DE USUARIO
    // =================================================================

    /**
     * Crea un nuevo usuario
     */
    async crearUsuario(datosUsuario, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const { cliente_id, username, password_hash } = datosUsuario;
            
            const [result] = await conn.execute(
                `INSERT INTO usuarios (cliente_id, username, password_hash, estado, fecha_registro, intentos_fallidos)
                 VALUES (?, ?, ?, 'ACTIVO', NOW(), 0)`,
                [cliente_id, username, password_hash]
            );

            return result.insertId;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Busca un usuario por username
     */
    async buscarUsuarioPorUsername(username, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const [rows] = await conn.execute(
                `SELECT u.*, c.cliente_id, c.rut, c.nombre, c.email 
                 FROM usuarios u 
                 INNER JOIN clientes c ON u.cliente_id = c.cliente_id 
                 WHERE u.username = ?`,
                [username]
            );

            return rows.length > 0 ? rows[0] : null;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Verifica si un username ya existe
     */
    async verificarUsernameExiste(username, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const [rows] = await conn.execute(
                'SELECT COUNT(*) as count FROM usuarios WHERE username = ?',
                [username]
            );
            
            return rows[0].count > 0;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Incrementa el contador de intentos fallidos
     */
    async incrementarIntentosFallidos(usuarioId, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            await conn.execute(
                'UPDATE usuarios SET intentos_fallidos = intentos_fallidos + 1 WHERE usuario_id = ?',
                [usuarioId]
            );

            // Verificar si debe bloquearse
            const [rows] = await conn.execute(
                'SELECT intentos_fallidos FROM usuarios WHERE usuario_id = ?',
                [usuarioId]
            );

            if (rows[0] && rows[0].intentos_fallidos >= 5) {
                await conn.execute(
                    'UPDATE usuarios SET estado = "BLOQUEADO" WHERE usuario_id = ?',
                    [usuarioId]
                );
            }
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Resetea el contador de intentos fallidos
     */
    async resetearIntentosFallidos(usuarioId, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            await conn.execute(
                'UPDATE usuarios SET intentos_fallidos = 0 WHERE usuario_id = ?',
                [usuarioId]
            );
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Actualiza la fecha de último acceso
     */
    async actualizarUltimoAcceso(usuarioId, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            await conn.execute(
                'UPDATE usuarios SET fecha_ultimo_acceso = NOW() WHERE usuario_id = ?',
                [usuarioId]
            );
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Obtiene todos los datos completos de un usuario
     */
    async obtenerDatosCompletos(usuarioId, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const [rows] = await conn.execute(
                `SELECT 
                    c.cliente_id, c.rut, c.nombre, c.email, c.telefono, c.direccion,
                    c.fecha_registro as fecha_registro_cliente, c.fecha_actualizacion as fecha_actualizacion_cliente,
                    u.usuario_id, u.username, u.estado as estado_usuario, u.fecha_registro as fecha_registro_usuario,
                    u.fecha_ultimo_acceso, u.intentos_fallidos,
                    p.perfil_id, p.tipo_perfil, p.permisos, p.preferencias, p.foto_perfil, p.biografia,
                    p.fecha_creacion as fecha_creacion_perfil
                FROM usuarios u
                INNER JOIN clientes c ON u.cliente_id = c.cliente_id
                LEFT JOIN perfiles p ON u.usuario_id = p.usuario_id
                WHERE u.usuario_id = ?`,
                [usuarioId]
            );

            if (rows.length === 0) return null;

            const datos = rows[0];
            
            // Parse JSON fields
            if (datos.permisos) {
                try {
                    datos.permisos = JSON.parse(datos.permisos);
                } catch (e) {
                    datos.permisos = {};
                }
            }

            if (datos.preferencias) {
                try {
                    datos.preferencias = JSON.parse(datos.preferencias);
                } catch (e) {
                    datos.preferencias = {};
                }
            }

            return datos;
        } finally {
            if (!connection) conn.end();
        }
    }

    // =================================================================
    // OPERACIONES DE PERFIL
    // =================================================================

    /**
     * Crea un perfil para un usuario
     */
    async crearPerfil(datosPerfil, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const { usuario_id, tipo_perfil, permisos, preferencias } = datosPerfil;
            
            const [result] = await conn.execute(
                `INSERT INTO perfiles (usuario_id, tipo_perfil, permisos, preferencias, fecha_creacion)
                 VALUES (?, ?, ?, ?, NOW())`,
                [
                    usuario_id,
                    tipo_perfil,
                    JSON.stringify(permisos || {}),
                    JSON.stringify(preferencias || {})
                ]
            );

            return result.insertId;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Actualiza el perfil de un usuario
     */
    async actualizarPerfil(usuarioId, datosPerfil, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const campos = [];
            const valores = [];

            if (datosPerfil.biografia !== undefined) {
                campos.push('biografia = ?');
                valores.push(datosPerfil.biografia);
            }

            if (datosPerfil.preferencias !== undefined) {
                campos.push('preferencias = ?');
                valores.push(JSON.stringify(datosPerfil.preferencias));
            }

            if (datosPerfil.foto_perfil !== undefined) {
                campos.push('foto_perfil = ?');
                valores.push(datosPerfil.foto_perfil);
            }

            if (campos.length === 0) return;

            campos.push('fecha_actualizacion = NOW()');
            valores.push(usuarioId);

            const query = `UPDATE perfiles SET ${campos.join(', ')} WHERE usuario_id = ?`;
            
            await conn.execute(query, valores);
        } finally {
            if (!connection) conn.end();
        }
    }

    // =================================================================
    // OPERACIONES DE SESIÓN
    // =================================================================

    /**
     * Crea una nueva sesión
     */
    async crearSesion(datosSesion, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const { usuario_id, token_sesion, ip_address, user_agent } = datosSesion;
            
            const [result] = await conn.execute(
                `INSERT INTO sesiones_usuario (usuario_id, token_sesion, ip_address, user_agent, fecha_inicio, activa)
                 VALUES (?, ?, ?, ?, NOW(), true)`,
                [usuario_id, token_sesion, ip_address, user_agent]
            );

            return result.insertId;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Verifica si una sesión está activa
     */
    async verificarSesionActiva(sesionId, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const [rows] = await conn.execute(
                'SELECT activa FROM sesiones_usuario WHERE sesion_id = ?',
                [sesionId]
            );

            return rows.length > 0 && rows[0].activa;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Cierra una sesión
     */
    async cerrarSesion(sesionId, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            await conn.execute(
                'UPDATE sesiones_usuario SET activa = false, fecha_fin = NOW() WHERE sesion_id = ?',
                [sesionId]
            );
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Cierra todas las sesiones de un usuario
     */
    async cerrarTodasLasSesiones(usuarioId, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            await conn.execute(
                'UPDATE sesiones_usuario SET activa = false, fecha_fin = NOW() WHERE usuario_id = ? AND activa = true',
                [usuarioId]
            );
        } finally {
            if (!connection) conn.end();
        }
    }

    // =================================================================
    // OPERACIONES DE AUDITORÍA
    // =================================================================

    /**
     * Registra una acción en la auditoría
     */
    async registrarAuditoria(datosAuditoria, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const {
                usuario_id,
                accion,
                descripcion,
                datos_anteriores,
                datos_nuevos,
                ip_address,
                user_agent,
                resultado
            } = datosAuditoria;

            await conn.execute(
                `INSERT INTO auditoria_usuario 
                (usuario_id, accion, descripcion, datos_anteriores, datos_nuevos, ip_address, user_agent, resultado, fecha_accion)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [
                    usuario_id,
                    accion,
                    descripcion,
                    datos_anteriores ? JSON.stringify(datos_anteriores) : null,
                    datos_nuevos ? JSON.stringify(datos_nuevos) : null,
                    ip_address,
                    user_agent,
                    resultado || 'EXITO'
                ]
            );
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Obtiene el historial de auditoría de un usuario
     */
    async obtenerHistorialAuditoria(usuarioId, limite = 50, offset = 0, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const [rows] = await conn.execute(
                `SELECT * FROM auditoria_usuario 
                 WHERE usuario_id = ? 
                 ORDER BY fecha_accion DESC 
                 LIMIT ? OFFSET ?`,
                [usuarioId, limite, offset]
            );

            return rows.map(row => {
                // Parse JSON fields
                if (row.datos_anteriores) {
                    try {
                        row.datos_anteriores = JSON.parse(row.datos_anteriores);
                    } catch (e) {
                        row.datos_anteriores = null;
                    }
                }

                if (row.datos_nuevos) {
                    try {
                        row.datos_nuevos = JSON.parse(row.datos_nuevos);
                    } catch (e) {
                        row.datos_nuevos = null;
                    }
                }

                return row;
            });
        } finally {
            if (!connection) conn.end();
        }
    }

    // =================================================================
    // TOKENS DE RECUPERACIÓN
    // =================================================================

    /**
     * Crea un token de recuperación de contraseña
     */
    async crearTokenRecuperacion(usuarioId, token, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            // Invalidar tokens anteriores
            await conn.execute(
                'UPDATE tokens_recuperacion SET usado = true WHERE usuario_id = ? AND usado = false',
                [usuarioId]
            );

            // Crear nuevo token (expira en 1 hora)
            await conn.execute(
                `INSERT INTO tokens_recuperacion (usuario_id, token, fecha_expiracion, fecha_creacion)
                 VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR), NOW())`,
                [usuarioId, token]
            );
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Verifica y usa un token de recuperación
     */
    async verificarTokenRecuperacion(token, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const [rows] = await conn.execute(
                `SELECT tr.*, u.usuario_id, u.username 
                 FROM tokens_recuperacion tr
                 INNER JOIN usuarios u ON tr.usuario_id = u.usuario_id
                 WHERE tr.token = ? AND tr.usado = false AND tr.fecha_expiracion > NOW()`,
                [token]
            );

            if (rows.length === 0) return null;

            // Marcar token como usado
            await conn.execute(
                'UPDATE tokens_recuperacion SET usado = true, fecha_uso = NOW() WHERE token = ?',
                [token]
            );

            return rows[0];
        } finally {
            if (!connection) conn.end();
        }
    }

    // =================================================================
    // UTILIDADES
    // =================================================================

    /**
     * Obtiene estadísticas del sistema de usuarios
     */
    async obtenerEstadisticas(connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            const [stats] = await conn.execute(`
                SELECT 
                    (SELECT COUNT(*) FROM clientes) as clientes_activos,
                    (SELECT COUNT(*) FROM usuarios WHERE estado = 'ACTIVO') as usuarios_activos,
                    (SELECT COUNT(*) FROM usuarios WHERE estado = 'BLOQUEADO') as usuarios_bloqueados,
                    (SELECT COUNT(*) FROM sesiones_usuario WHERE activa = true) as sesiones_activas,
                    (SELECT COUNT(*) FROM usuarios WHERE fecha_ultimo_acceso >= DATE_SUB(NOW(), INTERVAL 7 DAY)) as usuarios_activos_semana,
                    (SELECT COUNT(*) FROM usuarios WHERE fecha_registro >= DATE_SUB(NOW(), INTERVAL 30 DAY)) as registros_ultimo_mes
            `);

            return stats[0];
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Limpia sesiones expiradas
     */
    async limpiarSesionesExpiradas(connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            // Marcar como inactivas las sesiones de más de 7 días
            const [result] = await conn.execute(
                'UPDATE sesiones_usuario SET activa = false, fecha_fin = NOW() WHERE activa = true AND fecha_inicio < DATE_SUB(NOW(), INTERVAL 7 DAY)'
            );

            return result.affectedRows;
        } finally {
            if (!connection) conn.end();
        }
    }

    /**
     * Obtiene usuarios para administración (con paginación)
     */
    async obtenerUsuariosPaginados(page = 1, limit = 20, filtros = {}, connection = null) {
        const conn = connection || await this.getConnection();
        
        try {
            let whereClause = 'WHERE 1=1';
            let params = [];

            if (filtros.estado) {
                whereClause += ' AND u.estado = ?';
                params.push(filtros.estado);
            }

            if (filtros.nombre) {
                whereClause += ' AND c.nombre LIKE ?';
                params.push(`%${filtros.nombre}%`);
            }

            if (filtros.email) {
                whereClause += ' AND c.email LIKE ?';
                params.push(`%${filtros.email}%`);
            }

            const offset = (page - 1) * limit;
            
            const [rows] = await conn.execute(
                `SELECT 
                    u.usuario_id, u.username, u.estado, u.fecha_registro, u.fecha_ultimo_acceso,
                    c.nombre, c.email, c.telefono, c.rut,
                    p.tipo_perfil
                FROM usuarios u
                INNER JOIN clientes c ON u.cliente_id = c.cliente_id
                LEFT JOIN perfiles p ON u.usuario_id = p.usuario_id
                ${whereClause}
                ORDER BY u.fecha_registro DESC
                LIMIT ? OFFSET ?`,
                [...params, limit, offset]
            );

            const [countResult] = await conn.execute(
                `SELECT COUNT(*) as total
                FROM usuarios u
                INNER JOIN clientes c ON u.cliente_id = c.cliente_id
                ${whereClause}`,
                params
            );

            return {
                usuarios: rows,
                total: countResult[0].total,
                page: page,
                totalPages: Math.ceil(countResult[0].total / limit)
            };
        } finally {
            if (!connection) conn.end();
        }
    }
}

module.exports = UsuariosService;