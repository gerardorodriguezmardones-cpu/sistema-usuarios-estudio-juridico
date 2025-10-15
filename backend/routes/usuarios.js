/**
 * RUTAS DEL SISTEMA DE USUARIOS
 * Define todos los endpoints del sistema de registro y gestión de usuarios
 * Basado en los casos de uso definidos en el modelo UML
 */

const express = require('express');
const UsuariosController = require('../controllers/usuariosController');
const router = express.Router();

// Crear instancia del controlador
const usuariosController = new UsuariosController();

// =================================================================
// RUTAS PÚBLICAS (No requieren autenticación)
// =================================================================

/**
 * POST /registro
 * Caso de uso: Registrarse
 * Permite a un nuevo cliente registrarse en el sistema
 */
router.post('/registro', async (req, res) => {
    await usuariosController.registrarUsuario(req, res);
});

/**
 * POST /login
 * Caso de uso: Iniciar Sesión
 * Autentica un usuario en el sistema
 */
router.post('/login', async (req, res) => {
    await usuariosController.iniciarSesion(req, res);
});

/**
 * POST /verificar-rut
 * Verifica si un RUT ya está registrado
 */
router.post('/verificar-rut', async (req, res) => {
    try {
        const { rut } = req.body;
        
        if (!rut) {
            return res.status(400).json({
                success: false,
                error: 'RUT es requerido'
            });
        }

        const rutExiste = await usuariosController.usuariosService.verificarRUTExiste(rut);
        
        res.json({
            success: true,
            existe: rutExiste
        });
    } catch (error) {
        console.error('Error verificando RUT:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
});

/**
 * POST /verificar-email
 * Verifica si un email ya está registrado
 */
router.post('/verificar-email', async (req, res) => {
    try {
        const { email } = req.body;
        
        if (!email) {
            return res.status(400).json({
                success: false,
                error: 'Email es requerido'
            });
        }

        const emailExiste = await usuariosController.usuariosService.verificarEmailExiste(email);
        
        res.json({
            success: true,
            existe: emailExiste
        });
    } catch (error) {
        console.error('Error verificando email:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
});

/**
 * POST /verificar-username
 * Verifica si un username ya está en uso
 */
router.post('/verificar-username', async (req, res) => {
    try {
        const { username } = req.body;
        
        if (!username) {
            return res.status(400).json({
                success: false,
                error: 'Username es requerido'
            });
        }

        const usernameExiste = await usuariosController.usuariosService.verificarUsernameExiste(username);
        
        res.json({
            success: true,
            existe: usernameExiste
        });
    } catch (error) {
        console.error('Error verificando username:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
});

// =================================================================
// MIDDLEWARE DE AUTENTICACIÓN
// =================================================================

// Aplicar middleware de autenticación a todas las rutas siguientes
router.use(async (req, res, next) => {
    await usuariosController.verificarToken(req, res, next);
});

// =================================================================
// RUTAS PROTEGIDAS (Requieren autenticación)
// =================================================================

/**
 * POST /logout
 * Caso de uso: Cerrar Sesión
 * Cierra la sesión del usuario autenticado
 */
router.post('/logout', async (req, res) => {
    await usuariosController.cerrarSesion(req, res);
});

/**
 * GET /perfil
 * Caso de uso: Ver Perfil
 * Obtiene los datos del perfil del usuario autenticado
 */
router.get('/perfil', async (req, res) => {
    await usuariosController.verPerfil(req, res);
});

/**
 * PUT /perfil
 * Caso de uso: Actualizar Perfil
 * Actualiza los datos del perfil del usuario autenticado
 */
router.put('/perfil', async (req, res) => {
    await usuariosController.actualizarPerfil(req, res);
});

/**
 * GET /sesiones
 * Obtiene las sesiones activas del usuario
 */
router.get('/sesiones', async (req, res) => {
    try {
        const usuarioId = req.user.usuario_id;
        
        const connection = await usuariosController.usuariosService.getConnection();
        const [sesiones] = await connection.execute(
            `SELECT sesion_id, ip_address, user_agent, fecha_inicio, activa
             FROM sesiones_usuario 
             WHERE usuario_id = ? AND activa = true 
             ORDER BY fecha_inicio DESC`,
            [usuarioId]
        );
        connection.end();

        res.json({
            success: true,
            data: sesiones
        });
    } catch (error) {
        console.error('Error obteniendo sesiones:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
});

/**
 * POST /cerrar-sesion/:sesionId
 * Cierra una sesión específica
 */
router.post('/cerrar-sesion/:sesionId', async (req, res) => {
    try {
        const usuarioId = req.user.usuario_id;
        const sesionId = req.params.sesionId;
        
        // Verificar que la sesión pertenece al usuario
        const connection = await usuariosController.usuariosService.getConnection();
        const [sesiones] = await connection.execute(
            'SELECT usuario_id FROM sesiones_usuario WHERE sesion_id = ?',
            [sesionId]
        );

        if (sesiones.length === 0 || sesiones[0].usuario_id !== usuarioId) {
            connection.end();
            return res.status(404).json({
                success: false,
                error: 'Sesión no encontrada'
            });
        }

        await usuariosController.usuariosService.cerrarSesion(sesionId, connection);
        connection.end();

        res.json({
            success: true,
            message: 'Sesión cerrada exitosamente'
        });
    } catch (error) {
        console.error('Error cerrando sesión:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
});

/**
 * POST /cerrar-todas-las-sesiones
 * Cierra todas las sesiones del usuario (excepto la actual)
 */
router.post('/cerrar-todas-las-sesiones', async (req, res) => {
    try {
        const usuarioId = req.user.usuario_id;
        const sesionActual = req.user.sesion_id;
        
        const connection = await usuariosController.usuariosService.getConnection();
        
        // Cerrar todas las sesiones excepto la actual
        await connection.execute(
            'UPDATE sesiones_usuario SET activa = false, fecha_fin = NOW() WHERE usuario_id = ? AND sesion_id != ? AND activa = true',
            [usuarioId, sesionActual]
        );
        
        connection.end();

        res.json({
            success: true,
            message: 'Todas las demás sesiones han sido cerradas'
        });
    } catch (error) {
        console.error('Error cerrando sesiones:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
});

/**
 * GET /historial-auditoria
 * Obtiene el historial de auditoría del usuario
 */
router.get('/historial-auditoria', async (req, res) => {
    try {
        const usuarioId = req.user.usuario_id;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;

        const historial = await usuariosController.usuariosService.obtenerHistorialAuditoria(
            usuarioId, 
            limit, 
            offset
        );

        res.json({
            success: true,
            data: historial,
            pagination: {
                page: page,
                limit: limit,
                total: historial.length
            }
        });
    } catch (error) {
        console.error('Error obteniendo historial:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
});

/**
 * POST /cambiar-password
 * Cambia la contraseña del usuario
 */
router.post('/cambiar-password', async (req, res) => {
    try {
        const usuarioId = req.user.usuario_id;
        const { passwordActual, passwordNueva } = req.body;

        // Validar entrada
        if (!passwordActual || !passwordNueva) {
            return res.status(400).json({
                success: false,
                error: 'Contraseña actual y nueva son requeridas'
            });
        }

        // Validar contraseña nueva
        if (!usuariosController.validarPassword(passwordNueva)) {
            return res.status(400).json({
                success: false,
                error: 'La nueva contraseña debe tener al menos 8 caracteres con mayúscula, minúscula, número y carácter especial'
            });
        }

        // Obtener usuario actual
        const connection = await usuariosController.usuariosService.getConnection();
        const [usuarios] = await connection.execute(
            'SELECT password_hash FROM usuarios WHERE usuario_id = ?',
            [usuarioId]
        );

        if (usuarios.length === 0) {
            connection.end();
            return res.status(404).json({
                success: false,
                error: 'Usuario no encontrado'
            });
        }

        // Verificar contraseña actual
        const bcrypt = require('bcrypt');
        const passwordValida = await bcrypt.compare(passwordActual, usuarios[0].password_hash);
        
        if (!passwordValida) {
            connection.end();
            return res.status(401).json({
                success: false,
                error: 'Contraseña actual incorrecta'
            });
        }

        // Encriptar nueva contraseña
        const nuevaPasswordHash = await bcrypt.hash(passwordNueva, 12);

        // Actualizar contraseña
        await connection.execute(
            'UPDATE usuarios SET password_hash = ? WHERE usuario_id = ?',
            [nuevaPasswordHash, usuarioId]
        );

        // Registrar en auditoría
        await usuariosController.usuariosService.registrarAuditoria({
            usuario_id: usuarioId,
            accion: 'CAMBIAR_PASSWORD',
            descripcion: 'Usuario cambió su contraseña',
            ip_address: req.ip,
            user_agent: req.get('User-Agent'),
            resultado: 'EXITO'
        }, connection);

        connection.end();

        res.json({
            success: true,
            message: 'Contraseña cambiada exitosamente'
        });

    } catch (error) {
        console.error('Error cambiando contraseña:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
});

/**
 * GET /validar-token
 * Valida si el token actual sigue siendo válido
 */
router.get('/validar-token', async (req, res) => {
    // Si llegamos aquí, el token ya fue validado por el middleware
    res.json({
        success: true,
        valid: true,
        usuario: {
            usuario_id: req.user.usuario_id,
            username: req.user.username,
            cliente_id: req.user.cliente_id
        }
    });
});

// =================================================================
// MANEJO DE ERRORES
// =================================================================

// Middleware de manejo de errores específico para estas rutas
router.use((error, req, res, next) => {
    console.error('Error en rutas de usuarios:', error);
    
    if (error.name === 'JsonWebTokenError') {
        return res.status(401).json({
            success: false,
            error: 'Token inválido'
        });
    }
    
    if (error.name === 'TokenExpiredError') {
        return res.status(401).json({
            success: false,
            error: 'Token expirado'
        });
    }
    
    res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
    });
});

module.exports = router;