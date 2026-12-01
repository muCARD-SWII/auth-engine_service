export const swaggerDocument = {
    openapi: "3.0.3",
    info: {
        title: "muCARD Identity/Auth API",
        version: "1.0.0",
        description:
            "Identity and Authentication service for muCARD. Bounded context: identity.",
    },
    servers: [{ url: "http://localhost:3001" }],
    components: {
        securitySchemes: {
            bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        },
        schemas: {
            AuthResponse: {
                type: "object",
                properties: {
                    token: { type: "string" },
                    user: { $ref: "#/components/schemas/UserResponse" },
                    needsPasswordSetup: { type: "boolean" },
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
                    user: { $ref: "#/components/schemas/UserResponse" },
                    newRecoveryCode: {
                        type: "string",
                        description:
                            "Nuevo código de recuperación generado tras el cambio de contraseña",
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
                properties: {
                    code: { type: "string" },
                    message: { type: "string" },
                },
            },
        },
    },
    paths: {
        "/auth/register": {
            post: {
                summary: "Register new user",
                description:
                    "Registra un usuario y devuelve el token, los datos del perfil y un código de recuperación inicial.",
                tags: ["Auth"],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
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
                            },
                        },
                    },
                },
                responses: {
                    201: {
                        description: "Created",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/AuthResponse",
                                },
                            },
                        },
                    },
                    409: {
                        description: "Email already in use",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/Error" },
                            },
                        },
                    },
                },
            },
        },
        "/auth/login": {
            post: {
                summary: "Login with email and password",
                tags: ["Auth"],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["email", "password"],
                                properties: {
                                    email: { type: "string", format: "email" },
                                    password: { type: "string" },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: "OK",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/AuthResponse",
                                },
                            },
                        },
                    },
                    401: {
                        description: "Invalid credentials",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/Error" },
                            },
                        },
                    },
                },
            },
        },
        "/auth/google": {
            post: {
                summary: "Login or register with Google",
                tags: ["Auth"],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["idToken"],
                                properties: { idToken: { type: "string" } },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: "OK",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/AuthResponse",
                                },
                            },
                        },
                    },
                    401: {
                        description: "Invalid Google token",
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/Error" },
                            },
                        },
                    },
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
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["password"],
                                properties: {
                                    password: { type: "string", minLength: 8 },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: "OK",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    properties: {
                                        user: {
                                            $ref: "#/components/schemas/UserResponse",
                                        },
                                        recoveryCode: {
                                            type: "string",
                                            description:
                                                "Código de recuperación generado",
                                        }, // 👈 Agregado
                                    },
                                },
                            },
                        },
                    },
                    401: { description: "Unauthorized" },
                    409: { description: "Password already set" },
                },
            },
        },
        "/auth/recover": {
            post: {
                summary: "Recover password with a recovery code",
                description:
                    "Cambia la contraseña usando el código de 6 dígitos y devuelve un nuevo código para futuros usos.",
                tags: ["Auth"],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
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
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: "OK",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/RecoverResponse",
                                },
                            },
                        },
                    },
                    400: { description: "Invalid or expired recovery code" },
                    404: { description: "User not found" },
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
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    properties: { ok: { type: "boolean" } },
                                },
                            },
                        },
                    },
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
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/UserResponse",
                                },
                            },
                        },
                    },
                    401: { description: "Unauthorized" },
                    404: { description: "User not found" },
                },
            },
            patch: {
                summary: "Update nickname",
                tags: ["Users"],
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["nickname"],
                                properties: {
                                    nickname: {
                                        type: "string",
                                        minLength: 3,
                                        maxLength: 20,
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: "OK",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/UserResponse",
                                },
                            },
                        },
                    },
                    401: { description: "Unauthorized" },
                    404: { description: "User not found" },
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
                responses: { 200: { description: "OK" } },
            },
        },
        "/ready": {
            get: {
                summary: "Readiness probe",
                tags: ["Infrastructure"],
                responses: {
                    200: { description: "Ready" },
                    503: { description: "Not ready" },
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
