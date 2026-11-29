# muCARD — Identity/Auth Service: Documento Síntesis de Arquitectura

> **Propósito de este documento:** servir como fuente única de verdad sobre el microservicio Identity/Auth del proyecto muCARD. Está escrito para que tanto un humano nuevo en el equipo como un asistente de IA puedan entender de inmediato qué hace, cómo está construido, con quién se comunica y qué reglas no puede violar.

---

## 1. Identidad del servicio

| Atributo | Valor |
|---|---|
| **Nombre** | Identity/Auth Service |
| **Bounded context** | Gestión de Identidad y Acceso |
| **Lenguaje** | Node.js (JavaScript) |
| **Base de datos** | Couchbase (dueño exclusivo) |
| **Comunicación entrante** | REST (desde Frontend) + JWKS (desde Lobby y Game Engine) |
| **Comunicación saliente** | Solo validación de `id_token` contra Google (endpoints públicos de Google) |
| **Participa en Kafka** | ❌ No |
| **Participa en partidas** | ❌ No |
| **Puerto por defecto** | `3001` (sugerido) |

**Responsabilidad en una frase:**
> Es la **fuente de verdad de identidad** del sistema: registra usuarios, autentica (local y Google), emite JWT RS256, expone la clave pública vía JWKS y gestiona el perfil identitario (email, nickname, métodos de autenticación). **No sabe nada de partidas, salas ni estadísticas.**

---

## 2. Posición del servicio en el sistema

```text
┌──────────────┐
│   Frontend   │
└──────┬───────┘
       │ 1. POST /auth/{register|login|google}
       │ 2. GET/PATCH /users/me
       │ 3. POST /auth/{recover|logout|set-password}
       ▼
┌────────────────────────────┐
│  Identity/Auth (Node.js)   │ ─── valida id_token ──► Google (público)
│  Couchbase: users,         │
│             recovery_codes │
└────────────┬───────────────┘
             │ 4. GET /.well-known/jwks.json
             │    (llamado 1 vez, cacheado)
             ▼
┌────────────────────────────┐         ┌────────────────────────────┐
│  Lobby & Stats (Java)      │         │  Game Engine (Python)      │
│  Valida JWT con JWKS       │         │  Valida JWT con JWKS       │
│  PostgreSQL                │         │  MongoDB + WebSocket       │
└────────────────────────────┘         └────────────────────────────┘
```

**Regla:** Lobby y Game Engine **nunca** llaman a Identity por request. Solo obtienen la clave pública de JWKS (al arranque o con TTL) y validan el JWT localmente. Identity **no** es consultado en cada operación.

---

## 3. Arquitecturas aplicadas

| Arquitectura | Cómo se manifiesta en este servicio |
|---|---|
| **Hexagonal (Ports & Adapters)** | `domain/ports/` define contratos; `infrastructure/` los implementa (Couchbase, JWT, Google, bcrypt, Express). `server.js` es el único que conoce implementaciones concretas |
| **DDD (Domain-Driven Design)** | Un único bounded context (`identity`), con entidad `User`, value objects (`Email`, `UserId`, `Nickname`, `PasswordHash`, `RecoveryCode`), errores de dominio y puertos |
| **JWT RS256 + JWKS** | Identity firma con clave **privada** RSA; expone la **pública** en `/.well-known/jwks.json`. Otros servicios validan sin llamar a Identity |
| **Google OAuth2** | Validación server-side del `id_token` de Google vía `google-auth-library`, contra las claves públicas de Google, verificando `aud`, `iss`, `exp`, `email_verified` |
| **Stateless logout** | No hay blacklist ni sesiones en servidor. El cliente descarta el JWT. Identity solo responde `200 OK` |
| **CQRS** | ❌ No aplica a este servicio (CQRS vive en Lobby & Stats) |
| **EDA / Kafka** | ❌ No aplica |
| **Service Mesh (Linkerd)** | Transparente: el pod corre con `linkerd.io/inject=enabled`; Identity no lo "sabe" pero obtiene mTLS + métricas automáticas |

---

## 4. Contrato externo

### 4.1 Endpoints funcionales

| # | Método | Ruta | Auth | Use case | Historia de usuario |
|---|---|---|---|---|---|
| 1 | POST | `/auth/register` | Público | `RegisterUser` | Registrar Nuevo Usuario |
| 2 | POST | `/auth/login` | Público | `LoginUser` | Autenticación de Usuario |
| 3 | POST | `/auth/google` | Público | `LoginWithGoogle` | *(extensión)* |
| 4 | POST | `/auth/set-password` | 🔒 JWT | `SetPassword` | *(extensión)* |
| 5 | POST | `/auth/recover` | Público | `RecoverPassword` | Recuperación de Contraseña |
| 6 | POST | `/auth/logout` | 🔒 JWT | `LogoutUser` | Cierre de Sesión |
| 7 | GET | `/users/me` | 🔒 JWT | `GetProfile` | Visualización de Perfil (parte identitaria) |
| 8 | PATCH | `/users/me` | 🔒 JWT | `UpdateNickname` | Cambiar Apodo |

### 4.2 Endpoints de infraestructura (no cuentan para el límite funcional)

| Método | Ruta | Función |
|---|---|---|
| GET | `/.well-known/jwks.json` | Clave pública RSA para validación de JWT por otros servicios |
| GET | `/health` | Liveness probe (K8s) |
| GET | `/ready` | Readiness probe (verifica Couchbase) |
| GET | `/metrics` | Prometheus (`prom-client`) |

### 4.3 Contrato del JWT (crítico para el resto del sistema)

**Header:**
```json
{ "alg": "RS256", "typ": "JWT", "kid": "mucard-2026-03" }
```

**Payload (claims):**
```json
{
  "sub": "8f3a2b1c-4d5e-6f70-8a9b-0c1d2e3f4a5b",
  "email": "juan.perez@gmail.com",
  "nickname": "JuanchoPro",
  "iss": "mucard-identity",
  "aud": "mucard-api",
  "iat": 1740857565,
  "exp": 1740861165
}
```

**Acuerdos fijos que NO pueden cambiar sin coordinar con Lobby y Game Engine:**
- `iss` = `"mucard-identity"` (valor fijo).
- `aud` = `"mucard-api"` (valor fijo).
- `sub` = `userId` (UUID v4). **Este es el identificador universal del jugador en todo el sistema.**
- `kid` = identificador de la clave en el JWKS. Debe coincidir entre el JWT y `/.well-known/jwks.json`.

**Formato de JWKS:**
```json
{
  "keys": [
    {
      "kty": "RSA",
      "kid": "mucard-2026-03",
      "use": "sig",
      "alg": "RS256",
      "n": "0vx7agoebGcQ...",
      "e": "AQAB"
    }
  ]
}
```

---

## 5. Estructura de carpetas y función de cada archivo

```text
muCard-identity/
├── src/
│   ├── contexts/
│   │   └── identity/
│   │       ├── domain/
│   │       ├── application/
│   │       └── infrastructure/
│   ├── shared/
│   ├── app.js
│   └── server.js
├── test/
├── scripts/
├── keys/
├── .env.example
├── docker-compose.yml
├── Dockerfile
├── init-couchbase.sh
├── package.json
└── README.md
```

### 5.1 `domain/` — **sin frameworks**

| Archivo | Función |
|---|---|
| `entities/User.js` | Entidad `User`. Invariantes: email válido, al menos uno de `passwordHash` o `googleId` presente. Métodos: `canLoginWithPassword()`, `canLoginWithGoogle()`, `linkGoogleId()`, `setPasswordHash()` |
| `value-objects/UserId.js` | UUID v4 validado |
| `value-objects/Email.js` | Normaliza a minúsculas y valida formato |
| `value-objects/Nickname.js` | Valida longitud (ej. 3-20) y caracteres |
| `value-objects/PasswordHash.js` | Encapsula el hash; nunca expone el texto plano |
| `value-objects/RecoveryCode.js` | `codeId`, `hash`, `expiresAt`, `used`. Método `isValid()` |
| `ports/UserRepository.js` | Interfaz: `findByEmail`, `findByGoogleId`, `findById`, `save`, `update` |
| `ports/RecoveryCodeRepository.js` | Interfaz: `save`, `findActiveByUserId`, `markUsed` |
| `ports/PasswordHasher.js` | Interfaz: `hash(plain)`, `verify(plain, hash)` |
| `ports/TokenService.js` | Interfaz: `sign(payload)`, `getPublicJwks()` |
| `ports/GoogleTokenValidator.js` | Interfaz: `validate(idToken) → { googleId, email, name, emailVerified }` |
| `ports/Clock.js` | Interfaz: `now()` (inyectable para tests) |
| `errors/*.js` | Errores semánticos: `EmailAlreadyInUseError`, `InvalidCredentialsError`, `UserNotFoundError`, `InvalidGoogleTokenError`, `InvalidRecoveryCodeError`, `PasswordAlreadySetError` |

**Regla dura:** si `domain/` importa `express`, `couchbase`, `jsonwebtoken`, `bcrypt` o `google-auth-library`, el diseño está violado.

### 5.2 `application/` — casos de uso

| Archivo | Función |
|---|---|
| `use-cases/RegisterUser.js` | Orquesta: validar email único, hashear password, crear `User`, persistir, emitir JWT. Retorna `AuthResponseDTO` |
| `use-cases/LoginUser.js` | Busca por email, verifica hash, emite JWT |
| `use-cases/LoginWithGoogle.js` | Valida `idToken` con `GoogleTokenValidator`. **Tres ramas:** (a) `googleId` ya existe → login; (b) email existe sin `googleId` → auto-link + login; (c) no existe → crea `User` google-only + login con flag `needsPasswordSetup: true` |
| `use-cases/SetPassword.js` | Añade `passwordHash` a un usuario google-only. Falla si ya tiene password (idempotencia controlada) |
| `use-cases/RecoverPassword.js` | Valida código de recuperación, verifica expiración, actualiza `passwordHash`, marca código como usado |
| `use-cases/LogoutUser.js` | Solo retorna `200 OK`. Stateless |
| `use-cases/GetProfile.js` | Busca por `sub` del JWT, retorna `UserResponseDTO` (nunca expone `passwordHash` ni `googleId`) |
| `use-cases/UpdateNickname.js` | Valida nuevo nickname, actualiza, retorna `UserResponseDTO` |
| `use-cases/GetJwks.js` | Delega a `TokenService.getPublicJwks()` |
| `dtos/requests/*.js` | Validación y parseo de bodies entrantes |
| `dtos/responses/*.js` | Forma de salida; **nunca** exponen `passwordHash`, `googleId` completo ni `recoveryCode` |

### 5.3 `infrastructure/` — **adaptadores**

| Archivo | Función |
|---|---|
| `persistence/CouchbaseUserRepository.js` | Implementa `UserRepository` con Couchbase SDK |
| `persistence/CouchbaseRecoveryCodeRepository.js` | Implementa `RecoveryCodeRepository` |
| `auth/JwtRsaTokenService.js` | Implementa `TokenService`. Firma con `jsonwebtoken` (RS256), deriva JWKS con `jose` |
| `auth/GoogleTokenValidatorImpl.js` | Implementa `GoogleTokenValidator` con `google-auth-library` |
| `auth/BcryptPasswordHasher.js` | Implementa `PasswordHasher` con `bcrypt` (rounds ≥ 10) |
| `http/controllers/AuthController.js` | Mapea req/res a use cases (register, login, google, set-password, recover, logout) |
| `http/controllers/UserController.js` | getProfile, updateNickname |
| `http/controllers/JwksController.js` | GET `/.well-known/jwks.json` |
| `http/routes/authRoutes.js` | Define rutas `/auth/*`, aplica `rateLimiter` y `authMiddleware` según corresponda |
| `http/routes/userRoutes.js` | Define rutas `/users/*` protegidas con `authMiddleware` |
| `http/routes/jwksRoutes.js` | Define `/.well-known/jwks.json` |
| `http/middlewares/authMiddleware.js` | Extrae `Bearer <JWT>`, verifica con clave pública, inyecta `req.user` |
| `http/middlewares/errorHandler.js` | Mapea errores de dominio → status HTTP (409, 401, 404, 400, 500) |
| `http/middlewares/rateLimiter.js` | `express-rate-limit` en `/auth/login`, `/auth/register`, `/auth/recover` |
| `http/middlewares/requestLogger.js` | Log estructurado por request |

### 5.4 `shared/` — código transversal

| Archivo | Función |
|---|---|
| `config/env.js` | Carga y valida variables de entorno. Falla al arrancar si falta algo obligatorio |
| `config/database.js` | Conexión a Couchbase (cluster, bucket, scopes, collections) |
| `config/indexes.js` | Crea índices N1QL al arrancar (idempotente) |
| `config/swagger.js` | Config OpenAPI 3 |
| `errors/AppError.js` | Base con `statusCode` y `code` |
| `observability/logger.js` | Pino/Winston, JSON estructurado |
| `observability/metrics.js` | `prom-client`, expone `/metrics` |
| `observability/health.js` | `/health` (liveness) y `/ready` (readiness — chequea Couchbase) |

### 5.5 Archivos raíz

| Archivo | Función |
|---|---|
| `src/app.js` | Monta Express, middlewares globales (CORS, JSON, logger), rutas, Swagger. **No conoce DB ni implementaciones** |
| `src/server.js` | **Composition root.** Único archivo que instancia adaptadores concretos y los inyecta en los use cases. Conecta Couchbase. Arranca HTTP |
| `scripts/generate-rsa-keys.js` | Genera `private.pem` y `public.pem` para dev |
| `keys/` | Pares RSA locales (gitignored en prod; en K8s vienen de Secrets) |
| `init-couchbase.sh` | Script de bootstrap del bucket/scope/collections |
| `docker-compose.yml` | Identity + Couchbase local |
| `Dockerfile` | Multi-stage build |
| `.env.example` | Plantilla de variables |
| `README.md` | Bounded context, extensiones al spec, contrato JWT, qué NO hace |
| `test/unit/application/use-cases/*` | Tests con puertos mockeados |
| `test/integration/auth.e2e.test.js` | Flujo HTTP → Couchbase (testcontainer) |

### 5.6 Archivos **eliminados** de la estructura previa del alumno

| Archivo eliminado | Razón |
|---|---|
| `config/eureka.js` | El spec prohíbe Eureka (reemplazado por Services de K8s) |
| `models/userModel.js` | Couchbase no tiene schema; se reemplaza por entidad `User` en `domain/entities/` |

---

## 6. Modelo de datos (Couchbase)

### 6.1 Bucket `users`, colección `users`

```json
{
  "_type": "user",
  "userId": "8f3a2b1c-4d5e-6f70-8a9b-0c1d2e3f4a5b",
  "email": "juan.perez@gmail.com",
  "emailVerified": true,
  "nickname": "JuanchoPro",
  "googleId": "104928374650192837465",
  "passwordHash": "$2b$12$eImiTXuWVxfM37uY4JANjQ...",
  "status": "active",
  "createdAt": "2026-02-14T10:30:00.000Z",
  "updatedAt": "2026-03-01T18:12:45.000Z",
  "lastLoginAt": "2026-03-01T18:12:45.000Z",
  "lastAuthMethod": "google"
}
```

**Variantes válidas del documento:**

| Caso | `googleId` | `passwordHash` | `authMethods` expuestos |
|---|---|---|---|
| Cuenta local | `null` | hash | `["local"]` |
| Cuenta Google-only | `"104..."` | `null` | `["google"]` |
| Google + password | `"104..."` | hash | `["google","local"]` |

**Invariante del dominio:** al menos uno de `passwordHash` o `googleId` debe estar presente.

### 6.2 Colección `recovery_codes`

```json
{
  "_type": "recovery_code",
  "codeId": "rc_9f8e7d6c",
  "userId": "8f3a2b1c-...",
  "codeHash": "$2b$12$Xk3...",
  "used": false,
  "expiresAt": "2026-03-15T10:30:00.000Z",
  "createdAt": "2026-03-01T10:30:00.000Z"
}
```

### 6.3 Índices N1QL

```sql
CREATE UNIQUE INDEX idx_users_email ON users(email) WHERE _type = 'user';
CREATE INDEX idx_users_googleId ON users(googleId) WHERE _type = 'user' AND googleId IS NOT NULL;
CREATE INDEX idx_users_nickname ON users(nickname) WHERE _type = 'user';
CREATE INDEX idx_recovery_userId ON recovery_codes(userId) WHERE _type = 'recovery_code';
```

---

## 7. Flujos principales

### 7.1 Registro local
```text
POST /auth/register { email, password, nickname }
  → RegisterUser: valida email único → hashea password → crea User → persiste
  → JwtRsaTokenService.sign(...) → devuelve JWT
  → 201 { token, user }
```

### 7.2 Login con Google (caso feliz)
```text
Frontend obtiene id_token de Google
  → POST /auth/google { idToken }
  → GoogleTokenValidatorImpl valida con JWKS de Google
  → LoginWithGoogle busca por googleId → encontrado
  → JwtRsaTokenService.sign(...) → JWT
  → 200 { token, user }
```

### 7.3 Login con Google, email ya existe sin googleId (auto-link)
```text
POST /auth/google { idToken }
  → GoogleTokenValidator retorna email verificado
  → UserRepository.findByEmail → existe, googleId == null
  → user.linkGoogleId(googleId) → save
  → emite JWT
  → 200 { token, user }
```

### 7.4 Registro con Google + set-password posterior
```text
1) POST /auth/google { idToken }
   → no existe → crea User { googleId, passwordHash: null }
   → 200 { token, user, needsPasswordSetup: true }

2) (UI muestra modal)

3) POST /auth/set-password { password } con Bearer JWT
   → SetPassword: valida JWT → verifica que no haya password → hashea → save
   → 200 { user }
```

### 7.5 Validación del JWT en otros servicios
```text
Lobby/Game Engine al arrancar (o con TTL):
  → GET /.well-known/jwks.json (a Identity)
  → cachea clave pública
En cada request:
  → verifica firma con clave pública, valida iss/aud/exp/kid
  → NO llama a Identity
```

---

## 8. Comunicación con el resto del proyecto

### 8.1 Entrante (quién llama a Identity)

| Origen | Endpoint | Frecuencia |
|---|---|---|
| Frontend | `/auth/*`, `/users/*` | Cada login/registro/perfil |
| Lobby & Stats | `/.well-known/jwks.json` | 1 vez al arranque (cacheado con TTL) |
| Game Engine | `/.well-known/jwks.json` | 1 vez al arranque (cacheado con TTL) |
| K8s | `/health`, `/ready` | Probes periódicas |
| Prometheus | `/metrics` | Scrape periódico |

### 8.2 Saliente (a quién llama Identity)

| Destino | Por qué | Frecuencia |
|---|---|---|
| Google (`www.googleapis.com/oauth2/v3/certs`) | Validar `id_token` | Cada login Google |

**Identity no llama a Lobby, ni a Game Engine, ni a Kafka.**

### 8.3 Qué datos comparte

| Dato | Mecanismo | Dirección |
|---|---|---|
| `userId` (`sub`) | Claim del JWT | Saliente (todos lo usan como identificador universal) |
| `email`, `nickname` | Claim del JWT + `GET /users/me` | Saliente (frontend) |
| Clave pública | JWKS | Saliente (Lobby, Game Engine) |
| Estadísticas | — | ❌ No pasa por Identity (viven en Lobby & Stats) |

---

## 9. Aspectos críticos a tener en cuenta

### 9.1 Reglas duras del proyecto

1. **`domain/` no importa frameworks.** Si `domain/User.js` importa `express` o `couchbase`, el diseño se considera violado.
2. **RS256, nunca HS256.** La clave privada vive solo en Identity; la pública en JWKS.
3. **`sub` = `userId` es inmutable.** Todo el sistema depende de este identificador. No cambiar el formato sin coordinar.
4. **`iss` y `aud` son contrato fijo.** `mucard-identity` y `mucard-api`. Si cambian, Lobby y Game Engine rompen.
5. **`kid` debe coincidir** entre el header del JWT y el JWKS. Documentar rotación si se implementa.
6. **Nunca exponer `passwordHash`, `googleId` completo ni `recoveryCode`** en respuestas. `UserResponseDTO` expone solo `{ userId, email, nickname, emailVerified, authMethods }`.
7. **Logout stateless.** No hay blacklist. No hay tabla de sesiones. Solo `200 OK`.
8. **Una sola base.** Identity es dueño exclusivo de Couchbase. No lee la base de Lobby ni la de Game Engine.
9. **La privada RSA no va en el repo.** En dev, `keys/` (gitignored). En K8s, viene de un Secret.
10. **Idempotencia en recuperación.** Un `recoveryCode` solo se puede usar una vez. Se marca `used: true`.

### 9.2 Errores comunes a evitar

| Error | Corrección |
|---|---|
| Validar JWT con HS256 | Usar RS256 con clave pública cacheada del JWKS |
| Llamar a Identity en cada request de Lobby/Game | Cachear JWKS con TTL |
| Guardar sesión en servidor | Logout stateless: cliente descarta JWT |
| Devolver `passwordHash` en `GET /users/me` | Solo `UserResponseDTO` con campos públicos |
| Meter lógica de Couchbase en `application/` | Persistencia solo en `infrastructure/persistence/` |
| Que el controller tenga lógica de negocio | Controller solo mapea req → use case → res |
| Instanciar adaptadores en `app.js` | Solo en `server.js` (composition root) |
| Añadir Kafka a Identity | Identity no publica ni consume eventos |
| Meter Eureka | Eliminado por spec (Services de K8s) |

### 9.3 Seguridad

- **Hash de passwords:** `bcrypt` rounds ≥ 10, o `argon2id`.
- **Rate limiting:** en `/auth/login`, `/auth/register`, `/auth/recover` (evita fuerza bruta).
- **Validación del `id_token` de Google:** verificar `aud` (tu client_id), `iss` (`accounts.google.com`), `exp`, `email_verified`.
- **CORS:** restringir a los orígenes del frontend.
- **HTTPS:** obligatorio en producción (en K8s, terminación TLS en el Ingress o en el mesh).
- **Nunca loggear** bodies de `/auth/login` ni `/auth/register` (pueden contener password).
- **`kid` rotation:** opcional para este corte, pero documentar el plan.

### 9.4 Observabilidad

- `/health` (liveness): responde 200 si el proceso está vivo.
- `/ready` (readiness): responde 200 si Couchbase está conectado.
- `/metrics`: expone contadores de negocio (`auth_login_success_total`, `auth_login_failure_total`, `auth_register_total`, `auth_google_total`).
- **Métricas de Linkerd** (automáticas al correr con `linkerd.io/inject=enabled`): latencia P50/P95/P99, success rate, tráfico.

### 9.5 Extensiones al spec (documentar en README)

| Extensión | Justificación |
|---|---|
| Coexistencia Google + password | Requerimiento del equipo: permitir iniciar con Google y también con password |
| Endpoint `/auth/set-password` | Flujo: usuario entra con Google → se le pide password → puede iniciar sin Google también |
| Endpoint `/auth/recover` | Historia "Recuperación de Contraseña" |
| Rate limiting | Defensa ante fuerza bruta (no exigido, pero recomendado) |

### 9.6 Qué **NO** hace este servicio (para evitar confusiones)

- ❌ No gestiona estadísticas (wins/losses/streak). Eso es de Lobby & Stats.
- ❌ No gestiona salas ni códigos de invitación. Eso es de Lobby & Stats.
- ❌ No gestiona estado de partida ni WebSocket. Eso es de Game Engine.
- ❌ No publica ni consume eventos Kafka.
- ❌ No participa en el flujo de una partida.
- ❌ No tiene BFF ni API Gateway.
- ❌ No usa Eureka.
- ❌ No tiene sesiones en servidor ni blacklist de JWT.
- ❌ No duplica nickname/email en otras bases.

---

## 10. Checklist de calidad para revisión

Antes de entregar, verificar:

- [ ] `domain/` no importa ningún framework (revisar con `grep -r "require('express')\|require('couchbase')" domain/`)
- [ ] JWT firmado en RS256, verificable con `/.well-known/jwks.json`
- [ ] `iss`, `aud`, `sub`, `kid` coinciden con lo acordado con Lobby y Game Engine
- [ ] `UserResponseDTO` no expone `passwordHash`, `googleId` completo ni `recoveryCode`
- [ ] Logout responde 200 sin tocar DB ni blacklist
- [ ] `/health`, `/ready`, `/metrics` operativos
- [ ] Rate limiting en `/auth/login` y `/auth/register`
- [ ] Validación estricta de `id_token` de Google (`aud`, `iss`, `exp`, `email_verified`)
- [ ] Tests unitarios de al menos `RegisterUser`, `LoginUser`, `LoginWithGoogle` con puertos mockeados
- [ ] `server.js` es el único que instancia adaptadores
- [ ] `README.md` documenta: bounded context, extensiones al spec, contrato JWT, qué NO hace
- [ ] `config/eureka.js` eliminado (código y `package.json`)
- [ ] Swagger/OpenAPI publicado en `/api-docs`
- [ ] Variables de entorno validadas al arranque (falla rápido si falta alguna)