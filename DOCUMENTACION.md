# DOCUMENTACION.md — BoviTrans MVP

> Documentación técnica generada con asistencia de Claude (Anthropic), acting as Arquitecto de Software Senior.  
> Última actualización: 2026-06-09

---

## Índice

1. [Descripción General](#1-descripción-general)
2. [Arquitectura de la Solución](#2-arquitectura-de-la-solución)
3. [Modelo de Datos (ERD)](#3-modelo-de-datos-erd)
4. [Decisiones de Diseño](#4-decisiones-de-diseño)
5. [API REST — Referencia de Endpoints](#5-api-rest--referencia-de-endpoints)
6. [Variables de Entorno](#6-variables-de-entorno)
7. [Cómo Correr el Proyecto con Docker](#7-cómo-correr-el-proyecto-con-docker)
8. [Estructura de Carpetas](#8-estructura-de-carpetas)
9. [Lógica de Negocio Central](#9-lógica-de-negocio-central)

---

## 1. Descripción General

**BoviTrans** es una plataforma logística web para digitalizar y optimizar el transporte terrestre de ganado vacuno. Permite a operadores logísticos:

- Gestionar su flota de camiones (registro, edición, estado)
- Recibir y administrar solicitudes de transporte de clientes
- Asignar camiones a solicitudes con cálculo automático de costos de combustible
- Recibir alertas cuando la capacidad del camión no es suficiente para la cantidad de ganado solicitada
- Visualizar rutas en un mapa interactivo (Leaflet + OpenStreetMap)
- Completar o cancelar viajes, liberando los recursos automáticamente

**Stack:** Next.js 16 (App Router) · PostgreSQL 15 · Docker · Leaflet.js · TypeScript

---

## 2. Arquitectura de la Solución

```
┌─────────────────────────────────────────────────────────────┐
│                    Docker Network (bridge)                   │
│                                                             │
│  ┌──────────────────────┐     ┌─────────────────────────┐  │
│  │   bovitrans_app      │     │    bovitrans_db          │  │
│  │   (Next.js 16)       │────▶│    (PostgreSQL 15)       │  │
│  │   Port: 3000         │     │    Port: 5432            │  │
│  │                      │     │                          │  │
│  │  ┌────────────────┐  │     │  ┌─────────────────────┐ │  │
│  │  │ App Router     │  │     │  │  trucks             │ │  │
│  │  │  /dashboard    │  │     │  │  transport_requests  │ │  │
│  │  │  /fleet        │  │     │  │  assignments        │ │  │
│  │  │  /requests     │  │     │  │  settings           │ │  │
│  │  └────────────────┘  │     │  └─────────────────────┘ │  │
│  │  ┌────────────────┐  │     │                          │  │
│  │  │ API Routes     │  │     │  Volume: postgres_data   │  │
│  │  │  /api/trucks   │  │     └─────────────────────────┘  │
│  │  │  /api/requests │  │                                   │
│  │  │  /api/assignments│ │                                   │
│  │  │  /api/stats    │  │                                   │
│  │  │  /api/settings │  │                                   │
│  │  └────────────────┘  │                                   │
│  └──────────────────────┘                                   │
└─────────────────────────────────────────────────────────────┘
```

### Flujo de Datos

```
Browser
  │
  ├── GET /dashboard        → StatsCards + tabla de solicitudes
  ├── GET /fleet            → Listado de camiones con estado
  ├── GET /requests/new     → Formulario + mapa Leaflet interactivo
  │
  └── API Routes (Next.js)
        │
        └── src/lib/db.ts   → Pool de conexiones PostgreSQL (pg)
              │
              └── PostgreSQL (Docker container)
```

### Patrones Clave

| Patrón | Implementación |
|--------|---------------|
| API REST semántica | Códigos HTTP 200/201/400/404/409/500 en todos los endpoints |
| Pool de conexiones | `pg.Pool` con singleton en `globalThis` para evitar re-creación en hot-reload |
| Transacciones DB | `withTransaction()` en operaciones multi-tabla (asignaciones) |
| Locking optimista | `SELECT ... FOR UPDATE` en la fila del camión antes de asignar |
| Estado centralizado | React `useState` + fetch manual (sin dependencia de SWR/Zustand) |

---

## 3. Modelo de Datos (ERD)

```
┌──────────────────────────────────────────────────────────────────────┐
│                         settings                                      │
│  key (PK VARCHAR)  │  value (TEXT)  │  updated_at                    │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                           trucks                                      │
│  id (PK UUID)                                                         │
│  license_plate  VARCHAR(20)  UNIQUE NOT NULL                          │
│  max_capacity   INT          NOT NULL  CHECK > 0                      │
│  fuel_consumption DECIMAL(6,2) NOT NULL  CHECK > 0   [L/Km]          │
│  status         VARCHAR(20)  DEFAULT 'available'                      │
│                 CHECK IN ('available','on_trip','maintenance',         │
│                           'inactive')                                 │
│  created_at / updated_at  TIMESTAMPTZ                                 │
└──────────────────────────────────────────────────────────────────────┘
                                   │ 1
                                   │
                                   │ N
┌──────────────────────────────────────────────────────────────────────┐
│                       transport_requests                              │
│  id (PK UUID)                                                         │
│  client_name        VARCHAR(150) NOT NULL                             │
│  client_phone       VARCHAR(30)                                       │
│  cattle_count       INT          NOT NULL  CHECK > 0                  │
│  origin_address     TEXT         NOT NULL                             │
│  origin_lat/lng     DECIMAL(10,7) NOT NULL                            │
│  destination_address TEXT        NOT NULL                             │
│  destination_lat/lng DECIMAL(10,7) NOT NULL                           │
│  distance_km        DECIMAL(10,2)  [calculado con Haversine]          │
│  status             VARCHAR(20)   DEFAULT 'pending'                   │
│                     CHECK IN ('pending','assigned','in_transit',       │
│                               'completed','cancelled')                │
│  notes              TEXT                                              │
│  created_at / updated_at  TIMESTAMPTZ                                 │
└──────────────────────────────────────────────────────────────────────┘
         │ 1                              │ 1
         │                               │
         │ N                             │ N
┌──────────────────────────────────────────────────────────────────────┐
│                         assignments                                   │
│  id (PK UUID)                                                         │
│  request_id  (FK → transport_requests.id)  ON DELETE RESTRICT         │
│  truck_id    (FK → trucks.id)              ON DELETE RESTRICT         │
│  fuel_price_per_liter  DECIMAL(8,2)  CHECK > 0                        │
│  fuel_cost_total       DECIMAL(12,2)  [snapshot al momento]           │
│  trips_required        INT  DEFAULT 1  CHECK >= 1                     │
│  capacity_warning      BOOLEAN  DEFAULT FALSE                         │
│  status                VARCHAR(20)  DEFAULT 'active'                  │
│                        CHECK IN ('active','completed','cancelled')    │
│  assigned_at / updated_at  TIMESTAMPTZ                                │
│                                                                       │
│  UNIQUE (request_id, status)  DEFERRABLE  [max 1 asignación activa]  │
└──────────────────────────────────────────────────────────────────────┘
```

### Índices

| Tabla | Columna | Razón |
|-------|---------|-------|
| `trucks` | `status` | Filtrado frecuente por camiones disponibles |
| `transport_requests` | `status` | Filtrado por estado en dashboard |
| `transport_requests` | `created_at DESC` | Ordenamiento por defecto |
| `assignments` | `request_id`, `truck_id`, `status` | Joins y búsqueda de asignación activa |

---

## 4. Decisiones de Diseño

### 4.1 UUID como clave primaria
Se usa `gen_random_uuid()` (pgcrypto) en lugar de `SERIAL` para evitar enumeración de IDs en la API y facilitar la eventual distribución del sistema.

### 4.2 Snapshot de precio de combustible en `assignments`
El campo `fuel_price_per_liter` se persiste en la tabla `assignments` al momento de crear la asignación. Esto garantiza que cambios futuros en el precio configurado no alteren el cálculo histórico de un viaje ya registrado.

### 4.3 Transacción con SELECT FOR UPDATE en la asignación
La operación `POST /api/assignments` es la más crítica del sistema — coordina tres escrituras (INSERT assignment + UPDATE request + UPDATE truck). Se usa:
- `BEGIN/COMMIT` explícito vía `withTransaction()`
- `SELECT ... FOR UPDATE` sobre el camión para prevenir race conditions (doble asignación concurrente)

### 4.4 distance_km calculado con Haversine en el servidor
La distancia se calcula en el servidor al crear la solicitud usando la fórmula de Haversine (también calculada en el cliente para preview en tiempo real). Esto garantiza consistencia: la distancia almacenada en DB no depende del cliente.

### 4.5 `status` del camión como máquina de estados
```
available ──[asignar]──▶ on_trip ──[completar/cancelar]──▶ available
available ──[admin]────▶ maintenance
available ──[admin]────▶ inactive
```
El PUT `/api/trucks/[id]` valida que el valor de `status` esté en el enum permitido y prohíbe forzar `available` si hay una asignación activa.

### 4.6 Pool singleton en Next.js (hot-reload safe)
En desarrollo, Next.js recarga módulos frecuentemente. El pool de `pg` se almacena en `globalThis._pgPool` para evitar crear una nueva conexión en cada recarga y agotar el límite de conexiones de PostgreSQL.

### 4.7 Leaflet con dynamic import (SSR disabled)
Leaflet accede al objeto `window` y no es compatible con SSR. Se usa `import('leaflet')` dentro de un `useEffect` para cargarlo solo en el cliente.

---

## 5. API REST — Referencia de Endpoints

### Camiones (`/api/trucks`)

| Método | Endpoint | Descripción | Status |
|--------|----------|-------------|--------|
| `GET` | `/api/trucks` | Lista todos los camiones. Query: `?status=available` | 200 |
| `POST` | `/api/trucks` | Crea un nuevo camión | 201 / 400 / 409 |
| `GET` | `/api/trucks/:id` | Obtiene un camión por ID | 200 / 404 |
| `PUT` | `/api/trucks/:id` | Actualiza datos de un camión | 200 / 400 / 404 / 409 |
| `DELETE` | `/api/trucks/:id` | Elimina un camión (si no tiene viajes activos) | 200 / 404 / 409 |

### Solicitudes (`/api/requests`)

| Método | Endpoint | Descripción | Status |
|--------|----------|-------------|--------|
| `GET` | `/api/requests` | Lista solicitudes. Query: `?status=pending` | 200 |
| `POST` | `/api/requests` | Crea nueva solicitud + calcula distancia | 201 / 400 |
| `GET` | `/api/requests/:id` | Detalle de solicitud con asignación activa | 200 / 404 |
| `PATCH` | `/api/requests/:id` | Actualiza estado. Si se cancela/completa, libera el camión | 200 / 400 / 404 |

### Asignaciones (`/api/assignments`)

| Método | Endpoint | Descripción | Status |
|--------|----------|-------------|--------|
| `GET` | `/api/assignments` | Lista todas las asignaciones con camión y solicitud | 200 |
| `POST` | `/api/assignments` | Crea asignación (transacción + FOR UPDATE) | 201 / 400 / 404 / 409 |
| `PATCH` | `/api/assignments/:id` | `{ action: "complete" \| "cancel" }` — Cierra el viaje y libera el camión | 200 / 400 / 404 / 409 |

### Otros

| Método | Endpoint | Descripción | Status |
|--------|----------|-------------|--------|
| `GET` | `/api/stats` | Métricas del dashboard (pendientes, disponibles, activos, costo hoy) | 200 |
| `GET` | `/api/settings` | Lista configuraciones del sistema | 200 |
| `PUT` | `/api/settings` | Upsert de una configuración por key | 200 / 400 |

### Formato de Respuesta

Todos los endpoints usan el mismo envelope:

```json
{
  "data": { ... },       // Presente en respuestas exitosas
  "error": "Mensaje",    // Presente en errores
  "message": "Texto"     // Opcional, confirmación de éxito
}
```

---

## 6. Variables de Entorno

Copiar `.env.example` como `.env` y ajustar valores:

```bash
cp .env.example .env
```

| Variable | Descripción | Default |
|----------|-------------|---------|
| `POSTGRES_DB` | Nombre de la base de datos | `bovitrans` |
| `POSTGRES_USER` | Usuario de PostgreSQL | `bovitrans_user` |
| `POSTGRES_PASSWORD` | Contraseña de PostgreSQL | `bovitrans_secret` |
| `DB_PORT` | Puerto del host para PostgreSQL | `5432` |
| `DATABASE_URL` | URL de conexión completa para la app | _(construida con las anteriores)_ |
| `APP_PORT` | Puerto del host para la app Next.js | `3000` |
| `NEXT_PUBLIC_APP_URL` | URL pública de la aplicación | `http://localhost:3000` |
| `NEXT_PUBLIC_FUEL_PRICE_DEFAULT` | Precio de combustible por defecto (PYG/L) | `1850` |

> ⚠️ **Nunca subir el archivo `.env` al repositorio.** Solo commitear `.env.example`.

---

## 7. Cómo Correr el Proyecto con Docker

### Requisitos Previos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado y corriendo
- Git

### Inicio Rápido (un solo comando)

```bash
# 1. Clonar el repositorio
git clone <URL_DEL_REPO>
cd bovitrans-mvp

# 2. Crear archivo de variables de entorno
cp .env.example .env

# 3. Levantar toda la infraestructura
docker compose up --build
```

La aplicación estará disponible en **http://localhost:3000**

### ¿Qué ocurre al ejecutar `docker compose up --build`?

1. Docker construye la imagen de Next.js (multi-stage: deps → builder → runner)
2. Se levanta el contenedor PostgreSQL (`bovitrans_db`)
3. El healthcheck valida que Postgres esté listo (`pg_isready`)
4. Una vez healthy, se inicia el contenedor de la app (`bovitrans_app`)
5. El archivo `init.sql` se ejecuta automáticamente, creando tablas y seed data
6. Next.js arranca en modo producción en el puerto 3000

### Comandos Útiles

```bash
# Ver logs en tiempo real
docker compose logs -f

# Detener servicios
docker compose down

# Detener y borrar volúmenes (reinicia la DB)
docker compose down -v

# Reconstruir solo la app (sin tocar la DB)
docker compose up --build app

# Acceder a la DB directamente
docker exec -it bovitrans_db psql -U bovitrans_user -d bovitrans
```

### Datos Semilla Incluidos

Al levantar por primera vez, la DB se inicializa con:

| Tabla | Registros de ejemplo |
|-------|---------------------|
| `settings` | Precio de combustible (₲1.850/L), moneda, nombre de app |
| `trucks` | 5 camiones: BCD-123 (30 cab), XYZ-456 (50 cab), MNO-789 (20 cab), PQR-321 (mantenimiento), STU-654 (60 cab) |
| `transport_requests` | 3 solicitudes con coordenadas reales de Paraguay (Concepción, CDE, Filadelfia) |

---

## 8. Estructura de Carpetas

```
bovitrans-mvp/
├── .claude/
│   ├── custom_instructions.md    # Instrucciones de contexto para Claude
│   └── skills.json               # Skills de Claude para el proyecto
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── assignments/
│   │   │   │   ├── route.ts      # POST (crear), GET (listar)
│   │   │   │   └── [id]/
│   │   │   │       └── route.ts  # PATCH (completar/cancelar)
│   │   │   ├── requests/
│   │   │   │   ├── route.ts      # GET (listar), POST (crear)
│   │   │   │   └── [id]/
│   │   │   │       └── route.ts  # GET (detalle), PATCH (actualizar estado)
│   │   │   ├── trucks/
│   │   │   │   ├── route.ts      # GET (listar), POST (crear)
│   │   │   │   └── [id]/
│   │   │   │       └── route.ts  # GET, PUT, DELETE
│   │   │   ├── settings/
│   │   │   │   └── route.ts      # GET, PUT
│   │   │   └── stats/
│   │   │       └── route.ts      # GET métricas dashboard
│   │   ├── dashboard/
│   │   │   └── page.tsx          # Panel principal con solicitudes y asignación
│   │   ├── fleet/
│   │   │   └── page.tsx          # Gestión de flota de camiones
│   │   ├── requests/
│   │   │   ├── page.tsx          # Listado de solicitudes
│   │   │   └── new/
│   │   │       └── page.tsx      # Formulario + mapa Leaflet
│   │   ├── globals.css           # Sistema de diseño completo (CSS variables)
│   │   ├── layout.tsx
│   │   └── page.tsx              # Redirect → /dashboard
│   ├── components/
│   │   ├── AssignmentPanel.tsx   # Panel de asignación con cálculo de combustible
│   │   ├── Sidebar.tsx           # Navegación lateral
│   │   ├── StatsCards.tsx        # Tarjetas de métricas del dashboard
│   │   ├── Toast.tsx             # Notificaciones temporales
│   │   └── TruckForm.tsx         # Formulario de camión (crear/editar)
│   └── lib/
│       ├── calculations.ts       # Haversine, costo combustible, checkCapacity
│       ├── constants.ts          # Labels de status compartidos
│       ├── db.ts                 # Pool PostgreSQL + helpers query/withTransaction
│       └── types.ts              # Interfaces TypeScript del dominio
├── BACKLOG.md                    # Épicas, US, criterios de aceptación, prompts
├── DOCUMENTACION.md              # Este archivo
├── Dockerfile                    # Multi-stage build (deps → builder → runner)
├── docker-compose.yml            # Orquestación app + db
├── init.sql                      # DDL + seed data
├── .env.example                  # Variables de entorno documentadas
└── next.config.ts                # Configuración Next.js (standalone output)
```

---

## 9. Lógica de Negocio Central

### Fórmula de Costo de Combustible

```typescript
// src/lib/calculations.ts
function calculateFuelCost(
  distanceKm: number,        // Calculado con Haversine
  fuelConsumptionLPerKm: number,  // Característica del camión
  fuelPricePerLiter: number       // Parametrizable por el operador
): number {
  return distanceKm * fuelConsumptionLPerKm * fuelPricePerLiter
}
```

**Ejemplo:** Asunción → Concepción (230 km) con camión BCD-123 (0.35 L/Km) a ₲1.850/L  
= 230 × 0.35 × 1850 = **₲148.925**

### Cálculo de Distancia (Haversine)

```typescript
function calculateHaversineDistance(lat1, lng1, lat2, lng2): number {
  const R = 6371 // Radio terrestre en km
  // ... fórmula Haversine estándar
  return Math.round(R * c * 100) / 100 // Redondeado a 2 decimales
}
```

### Regla de Capacidad

```typescript
function checkCapacity(cattleCount, truckMaxCapacity) {
  return {
    sufficient: cattleCount <= truckMaxCapacity,
    tripsRequired: Math.ceil(cattleCount / truckMaxCapacity)
  }
}
```

Si `sufficient === false`, el sistema muestra una alerta en el `AssignmentPanel` indicando cuántos viajes serían necesarios, permitiendo al operador decidir si continúa o elige un camión con mayor capacidad.

### Máquina de Estados de una Solicitud

```
[pending] ──[asignar camión]──▶ [assigned] ──[completar]──▶ [completed]
                                           ──[cancelar]──▶  [cancelled]
[pending] ──[cancelar]──────────────────────────────────▶  [cancelled]
```

Al transicionar a `completed` o `cancelled`, el sistema automáticamente:
1. Cierra la asignación activa (`assignments.status = 'completed'/'cancelled'`)
2. Libera el camión (`trucks.status = 'available'`)

Todo dentro de una única transacción de base de datos.
