// Helpers para no repetir estructuras
const json = (schema) => ({ "application/json": { schema } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const useResponse = (name) => ({ $ref: `#/components/responses/${name}` });
const domainError = (description) => ({
    description,
    content: json(ref("Error")),
});
const authBody = (description = "OK") => ({
    description,
    content: json(ref("AuthResponse")),
});

export const swaggerDocument = {
    openapi: "3.0.3",
    info: {
        title: "muCARD Identity/Auth API",
        version: "1.1.0",
        description:
            "Identity and Authentication service for muCARD. Bounded context: identity.",
    },
    servers: [
        {
            url: "/",
            description: "Mismo host desde el que se abre esta documentación",
        },
        { url: "http://localhost:3001", description: "Local" },
    ],
    tags: [
        { name: "Auth", description: "Registro, login y recuperación" },
        { name: "Users", description: "Perfil del usuario autenticado" },
        { name: "Infrastructure", description: "Salud, métricas y claves públicas" },
    ],
    components: {
        securitySchemes: {
            bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        },
        schemas: {
            AuthResponse: {
                type: "object",
                properties: {
                    token: { type: "string" },
                    user: ref("UserResponse"),
                    needsPasswordSetup: {
                        type: "boolean",
                        description:
                            "Solo se devuelve (true) cuando Google crea un usuario nuevo sin contraseña.",
                    },
                    recoveryCode: {
                        type: "string",
                        description:
                            "Código de recuperación de 6 dígitos. Solo se devuelve al registrarse.",
                    },
                },
            },
            RecoverResponse: {
                type: "object",
                properties: {
                    user: ref("UserResponse"),
                    newRecoveryCode: {
                        type: "string",
                        description:
                            "Nuevo código de recuperación generado tras el cambio de contraseña",
                    },
                },
            },
            SetPasswordResponse: {
                type: "object",
                properties: {
                    user: ref("UserResponse"),
                    recoveryCode: {
                        type: "string",
                        description: "Código de recuperación generado",
                    },
                },
            },
            UserResponse: {
                type: "object",
                properties: {
                    userId: { type: "string", format: "uuid" },
                    email: { type: "string", format: "email" },
                    nickname: { type: "string" },
                    emailVerified: { type: "boolean" },
                    authMethods: {
                        type: "array",
                        items: { type: "string", enum: ["local", "google"] },
                    },
                },
            },
            Error: {
                type: "object",
                description: "Error de dominio o interno",
                properties: {
                    code: {
                        type: "string",
                        example: "USER_NOT_FOUND",
                        description:
                            "EMAIL_ALREADY_IN_USE, INVALID_CREDENTIALS, INVALID_GOOGLE_TOKEN, INVALID_RECOVERY_CODE, PASSWORD_ALREADY_SET, USER_NOT_FOUND, INVALID_NICKNAME, INTERNAL_ERROR",
                    },
                    message: { type: "string" },
                },
            },
            AuthTokenError: {
                type: "object",
                description:
                    "Error del middleware de autenticación (formato distinto a Error)",
                properties: {
                    error: {
                        type: "string",
                        example: "Invalid or expired token",
                        description:
                            "'Missing bearer token' o 'Invalid or expired token'",
                    },
                },
            },
        },
        responses: {
            Unauthorized: {
                description: "Token ausente, inválido o vencido",
                content: json(ref("AuthTokenError")),
            },
            TooManyRequests: {
                description:
                    "Límite de solicitudes superado (100 por 15 minutos). Respuesta en texto plano.",
            },
            InternalError: {
                description: "Error interno (INTERNAL_ERROR)",
                content: json(ref("Error")),
            },
        },
    },
    paths: {
        "/auth/register": {
            post: {
                summary: "Register new user",
                description:
                    "Registra un usuario y devuelve el token, los datos del perfil y un código de recuperación inicial. Tiene límite de solicitudes.",
                tags: ["Auth"],
                requestBody: {
                    required: true,
                    content: json({
                        type: "object",
                        required: ["email", "password", "nickname"],
                        properties: {
                            email: { type: "string", format: "email" },
                            password: { type: "string", minLength: 8 },
                            nickname: {
                                type: "string",
                                minLength: 3,
                                maxLength: 20,
                            },
                        },
                    }),
                },
                responses: {
                    201: authBody("Created"),
                    409: domainError("Email already in use (EMAIL_ALREADY_IN_USE)"),
                    429: useResponse("TooManyRequests"),
                    500: useResponse("InternalError"),
                },
            },
        },
        "/auth/login": {
            post: {
                summary: "Login with email and password",
                description: "Tiene límite de solicitudes.",
                tags: ["Auth"],
                requestBody: {
                    required: true,
                    content: json({
                        type: "object",
                        required: ["email", "password"],
                        properties: {
                            email: { type: "string", format: "email" },
                            password: { type: "string" },
                        },
                    }),
                },
                responses: {
                    200: authBody(),
                    401: domainError(
                        "Invalid credentials (INVALID_CREDENTIALS). También aplica a cuentas solo-Google sin contraseña.",
                    ),
                    429: useResponse("TooManyRequests"),
                    500: useResponse("InternalError"),
                },
            },
        },
        "/auth/google": {
            post: {
                summary: "Login or register with Google",
                description:
                    "Si el googleId ya existe inicia sesión; si el correo ya existe, vincula la cuenta; si no, crea un usuario nuevo (con needsPasswordSetup: true).",
                tags: ["Auth"],
                requestBody: {
                    required: true,
                    content: json({
                        type: "object",
                        required: ["idToken"],
                        properties: { idToken: { type: "string" } },
                    }),
                },
                responses: {
                    200: authBody(),
                    401: domainError("Invalid Google token (INVALID_GOOGLE_TOKEN)"),
                    500: useResponse("InternalError"),
                },
            },
        },
        "/auth/set-password": {
            post: {
                summary: "Set password for a Google-only account",
                tags: ["Auth"],
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: json({
                        type: "object",
                        required: ["password"],
                        properties: {
                            password: { type: "string", minLength: 8 },
                        },
                    }),
                },
                responses: {
                    200: {
                        description: "OK",
                        content: json(ref("SetPasswordResponse")),
                    },
                    401: useResponse("Unauthorized"),
                    404: domainError("User not found (USER_NOT_FOUND)"),
                    409: domainError("Password already set (PASSWORD_ALREADY_SET)"),
                    500: useResponse("InternalError"),
                },
            },
        },
        "/auth/recover": {
            post: {
                summary: "Recover password with a recovery code",
                description:
                    "Cambia la contraseña usando el código de 6 dígitos y devuelve un nuevo código para futuros usos. Tiene límite de solicitudes.",
                tags: ["Auth"],
                requestBody: {
                    required: true,
                    content: json({
                        type: "object",
                        required: ["email", "codeId", "newPassword"],
                        properties: {
                            email: {
                                type: "string",
                                format: "email",
                                description: "El correo del usuario",
                            },
                            codeId: {
                                type: "string",
                                description:
                                    'El código de recuperación de 6 dígitos (ej. "123456")',
                            },
                            newPassword: {
                                type: "string",
                                minLength: 8,
                                description: "La nueva contraseña",
                            },
                        },
                    }),
                },
                responses: {
                    200: {
                        description: "OK",
                        content: json(ref("RecoverResponse")),
                    },
                    400: domainError(
                        "Invalid or expired recovery code (INVALID_RECOVERY_CODE)",
                    ),
                    404: domainError("User not found (USER_NOT_FOUND)"),
                    429: useResponse("TooManyRequests"),
                    500: useResponse("InternalError"),
                },
            },
        },
        "/auth/logout": {
            post: {
                summary: "Logout (stateless)",
                tags: ["Auth"],
                security: [{ bearerAuth: [] }],
                responses: {
                    200: {
                        description: "OK",
                        content: json({
                            type: "object",
                            properties: { ok: { type: "boolean" } },
                        }),
                    },
                    401: useResponse("Unauthorized"),
                },
            },
        },
        "/users/me": {
            get: {
                summary: "Get current user profile",
                tags: ["Users"],
                security: [{ bearerAuth: [] }],
                responses: {
                    200: {
                        description: "OK",
                        content: json(ref("UserResponse")),
                    },
                    401: useResponse("Unauthorized"),
                    404: domainError("User not found (USER_NOT_FOUND)"),
                    500: useResponse("InternalError"),
                },
            },
            patch: {
                summary: "Update nickname",
                tags: ["Users"],
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: json({
                        type: "object",
                        required: ["nickname"],
                        properties: {
                            nickname: {
                                type: "string",
                                minLength: 3,
                                maxLength: 20,
                            },
                        },
                    }),
                },
                responses: {
                    200: {
                        description: "OK",
                        content: json(ref("UserResponse")),
                    },
                    400: domainError(
                        "Nickname must be between 3 and 20 characters (INVALID_NICKNAME)",
                    ),
                    401: useResponse("Unauthorized"),
                    404: domainError("User not found (USER_NOT_FOUND)"),
                    500: useResponse("InternalError"),
                },
            },
        },
        "/.well-known/jwks.json": {
            get: {
                summary: "Public RSA key set for JWT validation",
                tags: ["Infrastructure"],
                responses: {
                    200: { description: "JWKS document" },
                },
            },
        },
        "/health": {
            get: {
                summary: "Liveness probe",
                tags: ["Infrastructure"],
                responses: {
                    200: {
                        description: "OK",
                        content: json({
                            type: "object",
                            properties: {
                                status: { type: "string", example: "ok" },
                            },
                        }),
                    },
                },
            },
        },
        "/ready": {
            get: {
                summary: "Readiness probe",
                tags: ["Infrastructure"],
                responses: {
                    200: {
                        description: "Ready",
                        content: json({
                            type: "object",
                            properties: {
                                status: { type: "string", example: "ready" },
                            },
                        }),
                    },
                    503: {
                        description: "Not ready",
                        content: json({
                            type: "object",
                            properties: {
                                status: { type: "string", example: "not_ready" },
                                reason: {
                                    type: "string",
                                    example: "Database not connected",
                                },
                            },
                        }),
                    },
                },
            },
        },
        "/metrics": {
            get: {
                summary: "Prometheus metrics",
                tags: ["Infrastructure"],
                responses: { 200: { description: "Metrics text" } },
            },
        },
    },
};