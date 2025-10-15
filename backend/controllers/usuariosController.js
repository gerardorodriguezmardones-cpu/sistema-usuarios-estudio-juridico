/**
 * CONTROLADOR DE USUARIOS
 * Maneja todas las operaciones relacionadas con el sistema de registro de usuarios
 * Basado en los casos de uso definidos en el modelo UML
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const UsuariosService = require('../services/UsuariosService');

class UsuariosController {
    constructor() {
        this.usuariosService = new UsuariosService();
        this.jwtSecret = process.env.JWT_SECRET || 'estudio_juridico_secret_2025';
        this.saltRounds = 12;
    }

    // =================================================================
    // CASO DE USO: REGISTRARSE
    // =================================================================
    
    /**
     * Registra un nuevo cliente y usuario en el sistema
     * POST /api/usuarios/registro
     */
    async registrarUsuario(req, res) {
        const connection = await this.usuariosService.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const {
                rut,
                nombre,
                email,
                telefono,
                direccion,
                username,
                password,
                acceptNotifications
            } = req.body;

            // Validar datos de entrada
            const validationResult = this.validarDatosRegistro(req.body);
            if (!validationResult.isValid) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    error: 'Datos de entrada inválidos',
                    details: validationResult.errors
                });
            }

            // Verificar que el RUT no existe
            const rutExiste = await this.usuariosService.verificarRUTExiste(rut, connection);
            if (rutExiste) {
                await connection.rollback();
                return res.status(409).json({
                    success: false,
                    error: 'El RUT ya está registrado en el sistema'
                });
            }

            // Verificar que el email no existe
            const emailExiste = await this.usuariosService.verificarEmailExiste(email, connection);
            if (emailExiste) {
                await connection.rollback();
                return res.status(409).json({
                    success: false,
                    error: 'El email ya está registrado en el sistema'
                });
            }

            // Verificar que el username no existe
            const usernameExiste = await this.usuariosService.verificarUsernameExiste(username, connection);
            if (usernameExiste) {
                await connection.rollback();
                return res.status(409).json({
                    success: false,
                    error: 'El nombre de usuario ya está en uso'
                });
            }

            // Encriptar contraseña
            const passwordHash = await bcrypt.hash(password, this.saltRounds);

            // Crear cliente
            const clienteId = await this.usuariosService.crearCliente({
                rut,
                nombre,
                email,
                telefono,
                direccion
            }, connection);

            // Crear usuario
            const usuarioId = await this.usuariosService.crearUsuario({
                cliente_id: clienteId,
                username,
                password_hash: passwordHash
            }, connection);

            // Crear perfil básico
            const perfilId = await this.usuariosService.crearPerfil({
                usuario_id: usuarioId,
                tipo_perfil: 'CLIENTE_BASICO',
                permisos: {
                    ver_perfil: true,
                    editar_perfil: true,
                    solicitar_citas: true,
                    ver_historial: false
                },
                preferencias: {
                    tema: 'claro',
                    notificaciones: acceptNotifications || false,
                    idioma: 'es'
                }
            }, connection);

            // Registrar en auditoría
            await this.usuariosService.registrarAuditoria({
                usuario_id: usuarioId,
                accion: 'REGISTRO',
                descripcion: 'Usuario registrado exitosamente en el sistema',
                ip_address: req.ip,
                user_agent: req.get('User-Agent'),
                resultado: 'EXITO'
            }, connection);

            await connection.commit();

            // Generar token para login automático (opcional)
            const token = this.generarJWT({
                usuario_id: usuarioId,
                cliente_id: clienteId,
                username: username
            });

            res.status(201).json({
                success: true,
                message: 'Usuario registrado exitosamente',
                data: {
                    cliente_id: clienteId,
                    usuario_id: usuarioId,
                    username: username,
                    email: email,
                    token: token
                }
            });

        } catch (error) {
            if (connection) {
                await connection.rollback();
            }
            console.error('Error en registrarUsuario:', error);
            
            res.status(500).json({
                success: false,
                error: 'Error interno del servidor',
                message: 'No se pudo completar el registro'
            });
        } finally {
            if (connection && connection.release) {
                connection.release();
            }
        }
    }

    // =================================================================
    // CASO DE USO: INICIAR SESIÓN
    // =================================================================
    
    /**
     * Autentica un usuario en el sistema
     * POST /api/usuarios/login
     */
    async iniciarSesion(req, res) {
        try {
            const { username, password, recordarme = false } = req.body;

            // Validar entrada
            if (!username || !password) {
                return res.status(400).json({
                    success: false,
                    error: 'Username y contraseña son requeridos'
                });
            }

            // Buscar usuario
            const usuario = await this.usuariosService.buscarUsuarioPorUsername(username);
            
            if (!usuario) {
                // Registrar intento fallido en auditoría
                await this.usuariosService.registrarAuditoria({
                    usuario_id: null,
                    accion: 'LOGIN',
                    descripcion: `Intento de login fallido - Usuario no encontrado: ${username}`,
                    ip_address: req.ip,
                    user_agent: req.get('User-Agent'),
                    resultado: 'ERROR'
                });

                return res.status(401).json({
                    success: false,
                    error: 'Credenciales inválidas'
                });
            }

            // Verificar estado del usuario
            if (usuario.estado === 'BLOQUEADO') {
                return res.status(423).json({
                    success: false,
                    error: 'Usuario bloqueado. Contacte al administrador.'
                });
            }

            if (usuario.estado === 'INACTIVO') {
                return res.status(403).json({
                    success: false,
                    error: 'Usuario inactivo. Contacte al administrador.'
                });
            }

            // Verificar contraseña
            const passwordValida = await bcrypt.compare(password, usuario.password_hash);
            
            if (!passwordValida) {
                // Incrementar contador de intentos fallidos
                await this.usuariosService.incrementarIntentosFallidos(usuario.usuario_id);
                
                // Registrar intento fallido
                await this.usuariosService.registrarAuditoria({
                    usuario_id: usuario.usuario_id,
                    accion: 'LOGIN',
                    descripcion: 'Intento de login fallido - Contraseña incorrecta',
                    ip_address: req.ip,
                    user_agent: req.get('User-Agent'),
                    resultado: 'ERROR'
                });

                return res.status(401).json({
                    success: false,
                    error: 'Credenciales inválidas'
                });
            }

            // Login exitoso - resetear intentos fallidos
            await this.usuariosService.resetearIntentosFallidos(usuario.usuario_id);
            
            // Actualizar fecha último acceso
            await this.usuariosService.actualizarUltimoAcceso(usuario.usuario_id);

            // Crear sesión
            const tokenSesion = this.generarTokenSesion();
            const sesionId = await this.usuariosService.crearSesion({
                usuario_id: usuario.usuario_id,
                token_sesion: tokenSesion,
                ip_address: req.ip,
                user_agent: req.get('User-Agent')
            });

            // Generar JWT
            const token = this.generarJWT({
                usuario_id: usuario.usuario_id,
                cliente_id: usuario.cliente_id,
                username: usuario.username,
                sesion_id: sesionId
            }, recordarme ? '30d' : '24h');

            // Registrar login exitoso
            await this.usuariosService.registrarAuditoria({
                usuario_id: usuario.usuario_id,
                accion: 'LOGIN',
                descripcion: 'Login exitoso',
                ip_address: req.ip,
                user_agent: req.get('User-Agent'),
                resultado: 'EXITO'
            });

            // Obtener datos completos del usuario
            const datosCompletos = await this.usuariosService.obtenerDatosCompletos(usuario.usuario_id);

            res.json({
                success: true,
                message: 'Login exitoso',
                data: {
                    token,
                    usuario: {
                        usuario_id: usuario.usuario_id,
                        username: usuario.username,
                        nombre: datosCompletos.nombre,
                        email: datosCompletos.email,
                        tipo_perfil: datosCompletos.tipo_perfil,
                        permisos: datosCompletos.permisos
                    },
                    sesion: {
                        sesion_id: sesionId,
                        expira: recordarme ? '30 días' : '24 horas'
                    }
                }
            });

        } catch (error) {
            console.error('Error en iniciarSesion:', error);
            res.status(500).json({
                success: false,
                error: 'Error interno del servidor'
            });
        }
    }

    // =================================================================
    // CASO DE USO: CERRAR SESIÓN
    // =================================================================
    
    /**
     * Cierra la sesión del usuario
     * POST /api/usuarios/logout
     */
    async cerrarSesion(req, res) {
        try {
            const usuarioId = req.user.usuario_id;
            const sesionId = req.user.sesion_id;

            // Cerrar sesión en la base de datos
            if (sesionId) {
                await this.usuariosService.cerrarSesion(sesionId);
            }

            // Registrar logout
            await this.usuariosService.registrarAuditoria({
                usuario_id: usuarioId,
                accion: 'LOGOUT',
                descripcion: 'Usuario cerró sesión',
                ip_address: req.ip,
                user_agent: req.get('User-Agent'),
                resultado: 'EXITO'
            });

            res.json({
                success: true,
                message: 'Sesión cerrada exitosamente'
            });

        } catch (error) {
            console.error('Error en cerrarSesion:', error);
            res.status(500).json({
                success: false,
                error: 'Error interno del servidor'
            });
        }
    }

    // =================================================================
    // CASO DE USO: VER PERFIL
    // =================================================================
    
    /**
     * Obtiene los datos del perfil del usuario
     * GET /api/usuarios/perfil
     */
    async verPerfil(req, res) {
        try {
            const usuarioId = req.user.usuario_id;

            const perfil = await this.usuariosService.obtenerDatosCompletos(usuarioId);
            
            if (!perfil) {
                return res.status(404).json({
                    success: false,
                    error: 'Perfil no encontrado'
                });
            }

            // Registrar visualización del perfil
            await this.usuariosService.registrarAuditoria({
                usuario_id: usuarioId,
                accion: 'VER_PERFIL',
                descripcion: 'Usuario visualizó su perfil',
                ip_address: req.ip,
                user_agent: req.get('User-Agent'),
                resultado: 'EXITO'
            });

            res.json({
                success: true,
                data: {
                    cliente_id: perfil.cliente_id,
                    rut: perfil.rut,
                    nombre: perfil.nombre,
                    email: perfil.email,
                    telefono: perfil.telefono,
                    direccion: perfil.direccion,
                    username: perfil.username,
                    tipo_perfil: perfil.tipo_perfil,
                    permisos: perfil.permisos,
                    preferencias: perfil.preferencias,
                    foto_perfil: perfil.foto_perfil,
                    biografia: perfil.biografia,
                    fecha_registro: perfil.fecha_registro_cliente,
                    fecha_ultimo_acceso: perfil.fecha_ultimo_acceso
                }
            });

        } catch (error) {
            console.error('Error en verPerfil:', error);
            res.status(500).json({
                success: false,
                error: 'Error interno del servidor'
            });
        }
    }

    // =================================================================
    // CASO DE USO: ACTUALIZAR PERFIL
    // =================================================================
    
    /**
     * Actualiza los datos del perfil del usuario
     * PUT /api/usuarios/perfil
     */
    async actualizarPerfil(req, res) {
        const connection = await this.usuariosService.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const usuarioId = req.user.usuario_id;
            const {
                nombre,
                email,
                telefono,
                direccion,
                biografia,
                preferencias
            } = req.body;

            // Obtener datos actuales para auditoría
            const datosAnteriores = await this.usuariosService.obtenerDatosCompletos(usuarioId);

            // Validar email si se está cambiando
            if (email && email !== datosAnteriores.email) {
                const emailExiste = await this.usuariosService.verificarEmailExiste(email, connection, usuarioId);
                if (emailExiste) {
                    await connection.rollback();
                    return res.status(409).json({
                        success: false,
                        error: 'El email ya está en uso por otro usuario'
                    });
                }
            }

            // Actualizar datos del cliente
            const datosCliente = { nombre, email, telefono, direccion };
            await this.usuariosService.actualizarCliente(datosAnteriores.cliente_id, datosCliente, connection);

            // Actualizar preferencias del perfil si se proporcionaron
            if (preferencias || biografia) {
                await this.usuariosService.actualizarPerfil(usuarioId, { biografia, preferencias }, connection);
            }

            // Registrar en auditoría
            await this.usuariosService.registrarAuditoria({
                usuario_id: usuarioId,
                accion: 'ACTUALIZAR_PERFIL',
                descripcion: 'Usuario actualizó su perfil',
                datos_anteriores: {
                    nombre: datosAnteriores.nombre,
                    email: datosAnteriores.email,
                    telefono: datosAnteriores.telefono,
                    direccion: datosAnteriores.direccion
                },
                datos_nuevos: datosCliente,
                ip_address: req.ip,
                user_agent: req.get('User-Agent'),
                resultado: 'EXITO'
            }, connection);

            await connection.commit();

            // Obtener datos actualizados
            const datosActualizados = await this.usuariosService.obtenerDatosCompletos(usuarioId);

            res.json({
                success: true,
                message: 'Perfil actualizado exitosamente',
                data: datosActualizados
            });

        } catch (error) {
            await connection.rollback();
            console.error('Error en actualizarPerfil:', error);
            res.status(500).json({
                success: false,
                error: 'Error interno del servidor'
            });
        } finally {
            connection.release();
        }
    }

    // =================================================================
    // VALIDACIONES Y UTILIDADES
    // =================================================================
    
    /**
     * Valida los datos de registro
     */
    validarDatosRegistro(datos) {
        const errors = [];
        
        // Validar RUT
        if (!datos.rut || !this.validarRUT(datos.rut)) {
            errors.push('RUT inválido');
        }

        // Validar nombre
        if (!datos.nombre || datos.nombre.trim().length < 3) {
            errors.push('Nombre debe tener al menos 3 caracteres');
        }

        // Validar email
        if (!datos.email || !this.validarEmail(datos.email)) {
            errors.push('Email inválido');
        }

        // Validar username
        if (!datos.username || !this.validarUsername(datos.username)) {
            errors.push('Username inválido (3-50 caracteres, solo letras, números y _)');
        }

        // Validar contraseña
        if (!datos.password || !this.validarPassword(datos.password)) {
            errors.push('Contraseña debe tener al menos 8 caracteres con mayúscula, minúscula, número y carácter especial');
        }

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }

    validarRUT(rut) {
        const rutLimpio = rut.replace(/\./g, '').replace('-', '');
        if (rutLimpio.length < 8 || rutLimpio.length > 9) return false;

        const cuerpo = rutLimpio.slice(0, -1);
        const dv = rutLimpio.slice(-1).toLowerCase();

        let suma = 0;
        let multiplicador = 2;

        for (let i = cuerpo.length - 1; i >= 0; i--) {
            suma += parseInt(cuerpo[i]) * multiplicador;
            multiplicador = multiplicador === 7 ? 2 : multiplicador + 1;
        }

        const dvCalculado = 11 - (suma % 11);
        let dvEsperado;

        if (dvCalculado === 11) {
            dvEsperado = '0';
        } else if (dvCalculado === 10) {
            dvEsperado = 'k';
        } else {
            dvEsperado = dvCalculado.toString();
        }

        return dv === dvEsperado;
    }

    validarEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    validarUsername(username) {
        const usernameRegex = /^[a-zA-Z0-9_]{3,50}$/;
        return usernameRegex.test(username);
    }

    validarPassword(password) {
        // Al menos 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,}$/;
        return passwordRegex.test(password);
    }

    generarJWT(payload, expiresIn = '24h') {
        return jwt.sign(payload, this.jwtSecret, { expiresIn });
    }

    generarTokenSesion() {
        return crypto.randomBytes(64).toString('hex');
    }

    // Middleware de autenticación
    async verificarToken(req, res, next) {
        try {
            const token = req.header('Authorization')?.replace('Bearer ', '');
            
            if (!token) {
                return res.status(401).json({
                    success: false,
                    error: 'Token de acceso requerido'
                });
            }

            const decoded = jwt.verify(token, this.jwtSecret);
            
            // Verificar que la sesión sigue activa
            if (decoded.sesion_id) {
                const sesionActiva = await this.usuariosService.verificarSesionActiva(decoded.sesion_id);
                if (!sesionActiva) {
                    return res.status(401).json({
                        success: false,
                        error: 'Sesión expirada'
                    });
                }
            }

            req.user = decoded;
            next();
        } catch (error) {
            return res.status(401).json({
                success: false,
                error: 'Token inválido'
            });
        }
    }
}

module.exports = UsuariosController;