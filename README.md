# muCARD Identity/Auth Service

Microservicio de identidad y autenticación del proyecto muCARD.

## Bounded Context

Este servicio es la **fuente de verdad de identidad** del sistema. Registra usuarios, autentica (local y Google), emite JWT RS256, expone la clave pública vía JWKS y gestiona el perfil identitario (email, nickname, métodos de autenticación).

**No sabe nada de partidas, salas, estadísticas ni Kafka.**

## Arquitectura

- **Hexagonal (Ports & Adapters):** `domain/ports/` define contratos; `infrastructure/` los implementa.
- **DDD:** Bounded context `identity` con entidad `User`, value objects, puertos y errores de dominio.
- **JWT RS256 + JWKS:** Identity firma con clave privada RSA; expone la pública en `/.well-known/jwks.json`.
- **Google OAuth2:** Validación server-side del `id_token` con `google-auth-library`.
- **Stateless logout:** No hay blacklist ni sesiones. El cliente descarta el JWT.

## Contrato JWT

| Claim | Valor |
|---|---|
| `iss` | `mucard-identity` |
| `aud` | `mucard-api` |
| `sub` | `userId` (UUID v4) — identificador universal del jugador |
| `kid` | Valor de `JWT_KID`. En `.env.example` es `mucard-2026-swii`; si la variable no existe, el código usa `mucard-2026-03` |
| `alg` | RS256 |
| `exp` | 1 hora desde emisión |

## Extensiones al spec

| Extensión | Justificación |
|---|---|
| `POST /auth/set-password` | Permite a usuarios Google-only añadir contraseña local |
| `POST /auth/recover` | Historia "Recuperación de Contraseña" |
| Coexistencia Google + password | Auto-link al hacer login con Google en cuenta existente |
| Rate limiting | Defensa ante fuerza bruta en `/auth/login`, `/auth/register`, `/auth/recover` |

## Métricas Prometheus

`GET /metrics` expone las métricas por defecto de Node.js (memoria, CPU, event loop) y estos contadores de negocio:

| Métrica | Se incrementa cuando |
|---|---|
| `auth_register_total` | Un registro se completa con éxito |
| `auth_login_success_total` | Un login local se completa con éxito |
| `auth_login_failure_total` | Un login local falla por credenciales inválidas |
| `auth_google_total` | Un login o registro con Google se completa |

Los contadores se incrementan en el adaptador HTTP (`AuthController`), no en los casos de uso. Este servicio no expone métricas HTTP por ruta (latencia o códigos de error); el Prometheus del stack de monitoreo está en el Game Engine.

## Lo que NO hace este servicio

- ❌ No gestiona estadísticas, salas ni partidas
- ❌ No publica ni consume eventos Kafka
- ❌ No usa Eureka (reemplazado por Services de K8s)
- ❌ No tiene sesiones en servidor ni blacklist de JWT
- ❌ No duplica datos de usuarios en otras bases

## Endpoints

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| POST | `/auth/register` | Público | Registro con email/password |
| POST | `/auth/login` | Público | Login local |
| POST | `/auth/google` | Público | Login/registro con Google |
| POST | `/auth/set-password` | 🔒 JWT | Añadir password a cuenta Google-only |
| POST | `/auth/recover` | Público | Recuperar contraseña con código |
| POST | `/auth/logout` | 🔒 JWT | Logout stateless |
| GET | `/users/me` | 🔒 JWT | Perfil identitario |
| PATCH | `/users/me` | 🔒 JWT | Cambiar nickname |
| GET | `/.well-known/jwks.json` | Público | Clave pública RSA para validación JWT |
| GET | `/health` | Público | Liveness probe |
| GET | `/ready` | Público | Readiness probe (verifica Couchbase) |
| GET | `/metrics` | Público | Prometheus metrics |
| GET | `/api-docs` | Público | Swagger UI |

## Configuración

Copia `.env.example` a `.env` y completa los valores:

```env
PORT=3001
COUCHBASE_CONNECTION_STRING=couchbase://couchbase
COUCHBASE_USERNAME=Administrator
COUCHBASE_PASSWORD=password
COUCHBASE_BUCKET=users
RSA_PRIVATE_KEY_PATH=./keys/private.pem
RSA_PUBLIC_KEY_PATH=./keys/public.pem
JWT_KID=mucard-2026-swii
GOOGLE_CLIENT_ID=your-google-client-id
```

## Desarrollo local

```bash
# Generar claves RSA (solo la primera vez)
node scripts/generate-rsa-keys.js

# Levantar Couchbase + servicio
docker compose up

# Inicializar bucket/scope/collections en Couchbase
./init-couchbase.sh

# Correr tests unitarios
node --test test/unit

# Correr tests de integración
node --test test/integration
```

## Reglas duras

1. `domain/` no importa frameworks (express, couchbase, bcrypt, jsonwebtoken, google-auth-library)
2. JWT firmado en RS256, nunca HS256
3. `sub` = `userId` UUID v4 — inmutable
4. `iss = "mucard-identity"`, `aud = "mucard-api"` — contrato fijo con Lobby y Game Engine
5. `kid` debe coincidir entre header del JWT y JWKS
6. `UserResponseDTO` nunca expone `passwordHash`, `googleId` completo ni `recoveryCode`
7. Logout stateless — sin blacklist
8. Clave privada RSA nunca en el repo (gitignored)
9. Idempotencia en recuperación — código se usa una sola vez
