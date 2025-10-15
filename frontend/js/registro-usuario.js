/**
 * SISTEMA DE REGISTRO DE USUARIOS
 * JavaScript para manejo de formulario de registro
 * Basado en los casos de uso y validaciones del modelo UML
 */

class RegistrationSystem {
    constructor() {
        this.currentStep = 1;
        this.totalSteps = 3;
        this.formData = {};
        this.isValidStep = [false, false, false];
        
        this.initializeEventListeners();
        this.initializeValidation();
    }

    initializeEventListeners() {
        // Botones de navegación
        document.getElementById('nextBtn').addEventListener('click', () => this.nextStep());
        document.getElementById('prevBtn').addEventListener('click', () => this.prevStep());
        document.getElementById('submitBtn').addEventListener('click', (e) => this.submitForm(e));

        // Toggle password visibility
        document.getElementById('togglePassword').addEventListener('click', () => this.togglePassword('password'));
        document.getElementById('toggleConfirmPassword').addEventListener('click', () => this.togglePassword('confirmPassword'));

        // Validación en tiempo real
        this.setupRealTimeValidation();
    }

    setupRealTimeValidation() {
        // RUT validation
        const rutInput = document.getElementById('rut');
        rutInput.addEventListener('input', (e) => {
            this.formatRUT(e.target);
            this.validateRUT(e.target);
        });

        // Email validation
        const emailInput = document.getElementById('email');
        emailInput.addEventListener('blur', (e) => this.validateEmail(e.target));

        // Username validation
        const usernameInput = document.getElementById('username');
        usernameInput.addEventListener('input', (e) => this.validateUsername(e.target));

        // Password validation
        const passwordInput = document.getElementById('password');
        passwordInput.addEventListener('input', (e) => {
            this.validatePassword(e.target);
            this.checkPasswordMatch();
        });

        // Confirm password validation
        const confirmPasswordInput = document.getElementById('confirmPassword');
        confirmPasswordInput.addEventListener('input', () => this.checkPasswordMatch());

        // Name validation
        const nombreInput = document.getElementById('nombre');
        nombreInput.addEventListener('input', (e) => this.validateName(e.target));

        // Phone validation
        const telefonoInput = document.getElementById('telefono');
        telefonoInput.addEventListener('input', (e) => this.validatePhone(e.target));
    }

    initializeValidation() {
        // Validate step 1 initially
        this.validateCurrentStep();
    }

    // =================================================================
    // NAVEGACIÓN ENTRE PASOS
    // =================================================================

    nextStep() {
        if (this.validateCurrentStep()) {
            if (this.currentStep < this.totalSteps) {
                this.currentStep++;
                this.updateStepDisplay();
                
                if (this.currentStep === 3) {
                    this.showConfirmationData();
                }
            }
        }
    }

    prevStep() {
        if (this.currentStep > 1) {
            this.currentStep--;
            this.updateStepDisplay();
        }
    }

    updateStepDisplay() {
        // Hide all steps
        for (let i = 1; i <= this.totalSteps; i++) {
            document.getElementById(`step${i}`).classList.add('d-none');
        }

        // Show current step
        document.getElementById(`step${this.currentStep}`).classList.remove('d-none');

        // Update step indicators
        this.updateStepIndicators();

        // Update progress bar
        this.updateProgressBar();

        // Update navigation buttons
        this.updateNavigationButtons();
    }

    updateStepIndicators() {
        const steps = document.querySelectorAll('.step');
        steps.forEach((step, index) => {
            const stepNumber = index + 1;
            step.classList.remove('active', 'completed');
            
            if (stepNumber < this.currentStep) {
                step.classList.add('completed');
            } else if (stepNumber === this.currentStep) {
                step.classList.add('active');
            }
        });
    }

    updateProgressBar() {
        const progress = (this.currentStep / this.totalSteps) * 100;
        const progressBar = document.getElementById('progressBar');
        progressBar.style.width = `${progress}%`;
        progressBar.textContent = `Paso ${this.currentStep} de ${this.totalSteps}`;
    }

    updateNavigationButtons() {
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');
        const submitBtn = document.getElementById('submitBtn');

        // Previous button
        if (this.currentStep === 1) {
            prevBtn.classList.add('d-none');
        } else {
            prevBtn.classList.remove('d-none');
        }

        // Next/Submit buttons
        if (this.currentStep === this.totalSteps) {
            nextBtn.classList.add('d-none');
            submitBtn.classList.remove('d-none');
        } else {
            nextBtn.classList.remove('d-none');
            submitBtn.classList.add('d-none');
        }
    }

    // =================================================================
    // VALIDACIONES
    // =================================================================

    validateCurrentStep() {
        let isValid = false;

        switch (this.currentStep) {
            case 1:
                isValid = this.validateStep1();
                break;
            case 2:
                isValid = this.validateStep2();
                break;
            case 3:
                isValid = this.validateStep3();
                break;
        }

        this.isValidStep[this.currentStep - 1] = isValid;
        return isValid;
    }

    validateStep1() {
        const rut = document.getElementById('rut');
        const nombre = document.getElementById('nombre');
        const email = document.getElementById('email');

        let isValid = true;

        // Validar RUT
        if (!this.validateRUT(rut)) {
            isValid = false;
        }

        // Validar nombre
        if (!this.validateName(nombre)) {
            isValid = false;
        }

        // Validar email
        if (!this.validateEmail(email)) {
            isValid = false;
        }

        return isValid;
    }

    validateStep2() {
        const username = document.getElementById('username');
        const password = document.getElementById('password');
        const confirmPassword = document.getElementById('confirmPassword');

        let isValid = true;

        // Validar username
        if (!this.validateUsername(username)) {
            isValid = false;
        }

        // Validar password
        if (!this.validatePassword(password)) {
            isValid = false;
        }

        // Validar confirmación de password
        if (!this.checkPasswordMatch()) {
            isValid = false;
        }

        return isValid;
    }

    validateStep3() {
        const acceptTerms = document.getElementById('acceptTerms');
        
        if (!acceptTerms.checked) {
            this.setFieldInvalid(acceptTerms);
            return false;
        } else {
            this.setFieldValid(acceptTerms);
            return true;
        }
    }

    // =================================================================
    // VALIDACIONES ESPECÍFICAS
    // =================================================================

    validateRUT(input) {
        const originalRut = input.value.trim();
        
        if (originalRut.length === 0) {
            this.setFieldInvalid(input, 'El RUT es obligatorio');
            return false;
        }

        // Limpiar RUT para validación (remover puntos y guión)
        const cleanRut = originalRut.replace(/\./g, '').replace('-', '');
        
        if (cleanRut.length < 8 || cleanRut.length > 9) {
            this.setFieldInvalid(input, 'RUT debe tener entre 8 y 9 caracteres');
            return false;
        }

        if (!this.isValidRUT(cleanRut)) {
            this.setFieldInvalid(input, 'RUT inválido - verifique el dígito verificador');
            return false;
        }

        this.setFieldValid(input);
        return true;
    }

    validateName(input) {
        const name = input.value.trim();
        
        if (name.length < 3) {
            this.setFieldInvalid(input, 'El nombre debe tener al menos 3 caracteres');
            return false;
        }

        if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(name)) {
            this.setFieldInvalid(input, 'El nombre solo puede contener letras y espacios');
            return false;
        }

        this.setFieldValid(input);
        return true;
    }

    validateEmail(input) {
        const email = input.value.trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        
        if (!emailRegex.test(email)) {
            this.setFieldInvalid(input, 'Ingresa un correo electrónico válido');
            return false;
        }

        this.setFieldValid(input);
        return true;
    }

    validateUsername(input) {
        const username = input.value.trim();
        
        if (username.length < 3 || username.length > 50) {
            this.setFieldInvalid(input, 'El nombre de usuario debe tener entre 3 y 50 caracteres');
            return false;
        }

        if (!/^[a-zA-Z0-9_]+$/.test(username)) {
            this.setFieldInvalid(input, 'Solo se permiten letras, números y guión bajo (_)');
            return false;
        }

        this.setFieldValid(input);
        return true;
    }

    validatePassword(input) {
        const password = input.value;
        
        if (password.length < 8) {
            this.setFieldInvalid(input, 'La contraseña debe tener al menos 8 caracteres');
            this.updatePasswordStrength(password, 'weak');
            return false;
        }

        const strength = this.calculatePasswordStrength(password);
        this.updatePasswordStrength(password, strength);

        if (strength === 'weak') {
            this.setFieldInvalid(input, 'La contraseña es muy débil');
            return false;
        }

        this.setFieldValid(input);
        return true;
    }

    validatePhone(input) {
        const phone = input.value.trim();
        
        if (phone.length === 0) {
            this.setFieldValid(input); // Campo opcional
            return true;
        }

        const phoneRegex = /^(\+56\s?)?([0-9]\s?){8,9}[0-9]$/;
        if (!phoneRegex.test(phone)) {
            this.setFieldInvalid(input, 'Formato de teléfono inválido');
            return false;
        }

        this.setFieldValid(input);
        return true;
    }

    checkPasswordMatch() {
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const confirmInput = document.getElementById('confirmPassword');

        if (confirmPassword.length === 0) {
            this.setFieldInvalid(confirmInput, 'Confirma tu contraseña');
            return false;
        }

        if (password !== confirmPassword) {
            this.setFieldInvalid(confirmInput, 'Las contraseñas no coinciden');
            return false;
        }

        this.setFieldValid(confirmInput);
        return true;
    }

    // =================================================================
    // UTILIDADES DE VALIDACIÓN
    // =================================================================

    isValidRUT(rut) {
        if (rut.length < 8 || rut.length > 9) return false;

        const body = rut.slice(0, -1);
        const dv = rut.slice(-1).toLowerCase();

        let sum = 0;
        let multiplier = 2;

        for (let i = body.length - 1; i >= 0; i--) {
            sum += parseInt(body[i]) * multiplier;
            multiplier = multiplier === 7 ? 2 : multiplier + 1;
        }

        const calculatedDv = 11 - (sum % 11);
        let expectedDv;

        if (calculatedDv === 11) {
            expectedDv = '0';
        } else if (calculatedDv === 10) {
            expectedDv = 'k';
        } else {
            expectedDv = calculatedDv.toString();
        }

        return dv === expectedDv;
    }

    formatRUT(input) {
        // Remover todo excepto números y K
        let value = input.value.replace(/[^0-9kK]/g, '');
        
        if (value.length === 0) {
            input.value = '';
            return;
        }

        // Separar cuerpo y dígito verificador
        const body = value.slice(0, -1);
        const dv = value.slice(-1);

        // Formatear el cuerpo con puntos
        let formattedBody = '';
        if (body.length > 0) {
            // Agregar puntos cada 3 dígitos desde la derecha
            const reversed = body.split('').reverse().join('');
            const withDots = reversed.match(/.{1,3}/g).join('.').split('').reverse().join('');
            formattedBody = withDots;
        }

        // Construir RUT final
        if (value.length > 1) {
            input.value = formattedBody + '-' + dv.toUpperCase();
        } else {
            input.value = value.toUpperCase();
        }
    }

    calculatePasswordStrength(password) {
        let score = 0;

        // Longitud
        if (password.length >= 8) score++;
        if (password.length >= 12) score++;

        // Complejidad
        if (/[a-z]/.test(password)) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^a-zA-Z0-9]/.test(password)) score++;

        if (score <= 2) return 'weak';
        if (score <= 4) return 'medium';
        return 'strong';
    }

    updatePasswordStrength(password, strength) {
        const strengthDiv = document.getElementById('passwordStrength');
        
        if (password.length === 0) {
            strengthDiv.classList.add('d-none');
            return;
        }

        strengthDiv.classList.remove('d-none');
        strengthDiv.className = 'password-strength';

        switch (strength) {
            case 'weak':
                strengthDiv.classList.add('strength-weak');
                strengthDiv.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Contraseña débil';
                break;
            case 'medium':
                strengthDiv.classList.add('strength-medium');
                strengthDiv.innerHTML = '<i class="fas fa-shield-alt"></i> Contraseña moderada';
                break;
            case 'strong':
                strengthDiv.classList.add('strength-strong');
                strengthDiv.innerHTML = '<i class="fas fa-shield-alt"></i> Contraseña fuerte';
                break;
        }
    }

    // =================================================================
    // UTILIDADES DE UI
    // =================================================================

    setFieldValid(input) {
        const formGroup = input.closest('.form-group') || input.closest('.form-check');
        formGroup.classList.remove('is-invalid');
        formGroup.classList.add('is-valid');
    }

    setFieldInvalid(input, message = null) {
        const formGroup = input.closest('.form-group') || input.closest('.form-check');
        formGroup.classList.remove('is-valid');
        formGroup.classList.add('is-invalid');

        if (message) {
            const feedback = formGroup.querySelector('.invalid-feedback');
            if (feedback) {
                feedback.textContent = message;
            }
        }
    }

    togglePassword(inputId) {
        const input = document.getElementById(inputId);
        const icon = document.querySelector(`#toggle${inputId.charAt(0).toUpperCase() + inputId.slice(1)} i`);

        if (input.type === 'password') {
            input.type = 'text';
            icon.classList.remove('fa-eye');
            icon.classList.add('fa-eye-slash');
        } else {
            input.type = 'password';
            icon.classList.remove('fa-eye-slash');
            icon.classList.add('fa-eye');
        }
    }

    showAlert(type, message, title = null) {
        const alertContainer = document.getElementById('alertContainer');
        const alertId = 'alert-' + Date.now();
        
        const alertHTML = `
            <div class="alert alert-${type} alert-dismissible fade show" id="${alertId}" role="alert">
                ${title ? `<strong>${title}</strong><br>` : ''}
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `;
        
        alertContainer.innerHTML = alertHTML;
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            const alertElement = document.getElementById(alertId);
            if (alertElement) {
                const bsAlert = new bootstrap.Alert(alertElement);
                bsAlert.close();
            }
        }, 5000);
    }

    // =================================================================
    // CONFIRMACIÓN Y ENVÍO
    // =================================================================

    showConfirmationData() {
        const formData = this.collectFormData();
        const confirmationHTML = `
            <div class="card">
                <div class="card-body">
                    <h6 class="card-title text-primary">
                        <i class="fas fa-user me-2"></i>Datos Personales
                    </h6>
                    <div class="row mb-3">
                        <div class="col-sm-4"><strong>RUT:</strong></div>
                        <div class="col-sm-8">${formData.rut}</div>
                    </div>
                    <div class="row mb-3">
                        <div class="col-sm-4"><strong>Nombre:</strong></div>
                        <div class="col-sm-8">${formData.nombre}</div>
                    </div>
                    <div class="row mb-3">
                        <div class="col-sm-4"><strong>Email:</strong></div>
                        <div class="col-sm-8">${formData.email}</div>
                    </div>
                    ${formData.telefono ? `
                    <div class="row mb-3">
                        <div class="col-sm-4"><strong>Teléfono:</strong></div>
                        <div class="col-sm-8">${formData.telefono}</div>
                    </div>
                    ` : ''}
                    ${formData.direccion ? `
                    <div class="row mb-3">
                        <div class="col-sm-4"><strong>Dirección:</strong></div>
                        <div class="col-sm-8">${formData.direccion}</div>
                    </div>
                    ` : ''}
                </div>
            </div>
            
            <div class="card mt-3">
                <div class="card-body">
                    <h6 class="card-title text-primary">
                        <i class="fas fa-key me-2"></i>Credenciales
                    </h6>
                    <div class="row mb-3">
                        <div class="col-sm-4"><strong>Usuario:</strong></div>
                        <div class="col-sm-8">${formData.username}</div>
                    </div>
                    <div class="row mb-3">
                        <div class="col-sm-4"><strong>Contraseña:</strong></div>
                        <div class="col-sm-8">••••••••</div>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('confirmationData').innerHTML = confirmationHTML;
    }

    collectFormData() {
        return {
            rut: document.getElementById('rut').value,
            nombre: document.getElementById('nombre').value,
            email: document.getElementById('email').value,
            telefono: document.getElementById('telefono').value,
            direccion: document.getElementById('direccion').value,
            username: document.getElementById('username').value,
            password: document.getElementById('password').value,
            acceptTerms: document.getElementById('acceptTerms').checked,
            acceptNotifications: document.getElementById('acceptNotifications').checked
        };
    }

    // =================================================================
    // ENVÍO DEL FORMULARIO
    // =================================================================

    async submitForm(e) {
        e.preventDefault();
        
        if (!this.validateCurrentStep()) {
            this.showAlert('danger', 'Por favor corrige los errores antes de continuar');
            return;
        }

        const submitBtn = document.getElementById('submitBtn');
        const originalText = submitBtn.innerHTML;
        
        try {
            // Deshabilitar botón y mostrar loading
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Creando cuenta...';
            
            const formData = this.collectFormData();
            
            const response = await fetch('/api/usuarios/registro', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });

            const result = await response.json();

            if (response.ok) {
                this.showAlert('success', '¡Cuenta creada exitosamente! Serás redirigido al login en unos segundos.', '¡Éxito!');
                
                // Redirigir después de 3 segundos
                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 3000);
                
            } else {
                throw new Error(result.error || 'Error al crear la cuenta');
            }

        } catch (error) {
            console.error('Error en registro:', error);
            this.showAlert('danger', error.message || 'Error al crear la cuenta. Inténtalo nuevamente.', 'Error');
            
            // Restaurar botón
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
        }
    }
}

// =================================================================
// INICIALIZACIÓN
// =================================================================

document.addEventListener('DOMContentLoaded', function() {
    // Inicializar sistema de registro
    window.registrationSystem = new RegistrationSystem();

    // Manejar tecla Enter
    document.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            const nextBtn = document.getElementById('nextBtn');
            const submitBtn = document.getElementById('submitBtn');
            
            if (!nextBtn.classList.contains('d-none')) {
                nextBtn.click();
            } else if (!submitBtn.classList.contains('d-none')) {
                submitBtn.click();
            }
        }
    });

    // Focus en primer campo
    document.getElementById('rut').focus();
});

// =================================================================
// UTILIDADES ADICIONALES
// =================================================================

// Función para limpiar el formulario
function resetForm() {
    const form = document.getElementById('registrationForm');
    form.reset();
    
    // Limpiar estados de validación
    const formGroups = form.querySelectorAll('.form-group, .form-check');
    formGroups.forEach(group => {
        group.classList.remove('is-valid', 'is-invalid');
    });
    
    // Resetear al paso 1
    window.registrationSystem.currentStep = 1;
    window.registrationSystem.updateStepDisplay();
}

// Función para mostrar/ocultar contraseñas globalmente
function toggleAllPasswords() {
    window.registrationSystem.togglePassword('password');
    window.registrationSystem.togglePassword('confirmPassword');
}