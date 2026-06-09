# BACKLOG.md — BoviTrans MVP

> Documento generado con asistencia de Claude (Anthropic), actuando como Analista de Negocios y Arquitecto de Software Senior.
> Ver sección **"Prompts utilizados"** al final de este archivo.

---

## Índice

- [Épicas del Proyecto](#épicas-del-proyecto)
- [ÉPICA 1 — Gestión de Flota](#épica-1--gestión-de-flota)
- [ÉPICA 2 — Gestión de Solicitudes de Transporte](#épica-2--gestión-de-solicitudes-de-transporte)
- [ÉPICA 3 — Asignación y Cálculo Logístico](#épica-3--asignación-y-cálculo-logístico)
- [ÉPICA 4 — Dashboard del Operador](#épica-4--dashboard-del-operador)
- [ÉPICA 5 — Infraestructura y DevOps](#épica-5--infraestructura-y-devops)
- [Prompts utilizados con Claude](#prompts-utilizados-con-claude)

---

## Épicas del Proyecto

| ID | Épica | Prioridad MoSCoW |
|----|-------|-----------------|
| E1 | Gestión de Flota de Camiones | Must Have |
| E2 | Gestión de Solicitudes de Transporte | Must Have |
| E3 | Asignación y Cálculo Logístico | Must Have |
| E4 | Dashboard del Operador con Mapa Interactivo | Must Have |
| E5 | Infraestructura, Docker y Documentación | Must Have |

---

## ÉPICA 1 — Gestión de Flota

> El operador logístico necesita registrar y administrar su flota de camiones con sus características técnicas para poder asignarlos a viajes de manera informada.

---

### US-01 — Registrar un camión

**Historia de Usuario**
> Como operador logístico, quiero registrar un nuevo camión en el sistema con su patente, capacidad de carga y consumo de combustible, para tener mi flota digitalizada y disponible para asignaciones.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador está en el módulo de flota | completa el formulario con patente, capacidad (cabezas) y consumo (L/Km) y presiona "Guardar" | el sistema registra el camión y lo muestra en la lista de flota |
| 2 | el operador intenta guardar un camión | la patente ingresada ya existe en el sistema | el sistema muestra un error: "La patente ya está registrada" y no duplica el registro |
| 3 | el operador intenta guardar un camión | algún campo obligatorio está vacío o con valor inválido (ej. capacidad = 0) | el sistema muestra mensajes de validación inline por campo antes de enviar |
| 4 | el camión se registra exitosamente | — | el sistema muestra una notificación de éxito y redirige al listado de flota |

**Tareas Técnicas**

- [ ] **T1.1** Crear tabla `trucks` en PostgreSQL (`id UUID`, `license_plate VARCHAR UNIQUE`, `max_capacity INT`, `fuel_consumption DECIMAL`, `status`, `created_at`, `updated_at`)
- [ ] **T1.2** Implementar `POST /api/trucks` — validación de entrada, inserción en DB, retorno 201
- [ ] **T1.3** Implementar validación de patente duplicada (HTTP 409 Conflict)
- [ ] **T1.4** Crear componente `TruckForm` con validación de campos en el cliente
- [ ] **T1.5** Crear página `/fleet/new` que consuma el endpoint
- [ ] **T1.6** Agregar notificación toast de éxito/error

---

### US-02 — Listar camiones de la flota

**Historia de Usuario**
> Como operador logístico, quiero ver todos los camiones registrados con sus datos técnicos y estado actual, para conocer mi flota disponible de un vistazo.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador navega al módulo de flota | la página carga | se muestra una tabla/grilla con todos los camiones: patente, capacidad, consumo y estado |
| 2 | no hay camiones registrados | la página carga | se muestra un estado vacío con un CTA para registrar el primer camión |
| 3 | el operador observa la lista | — | cada camión muestra visualmente si está "disponible", "en viaje" u "otro estado" con un badge de color |

**Tareas Técnicas**

- [ ] **T2.1** Implementar `GET /api/trucks` — retorna lista completa con status HTTP 200
- [ ] **T2.2** Crear componente `TruckTable` o `TruckGrid`
- [ ] **T2.3** Crear página `/fleet` con fetch de datos (Server Component o Client con SWR)
- [ ] **T2.4** Implementar estado vacío con ilustración y botón "Registrar camión"
- [ ] **T2.5** Añadir badges de estado con colores semánticos (verde/amarillo/gris)

---

### US-03 — Editar datos de un camión

**Historia de Usuario**
> Como operador logístico, quiero poder editar los datos de un camión registrado, para corregir errores o actualizar información técnica del vehículo.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador está en el listado de flota | hace clic en "Editar" sobre un camión | se abre el formulario de edición precargado con los datos actuales del camión |
| 2 | el operador modifica datos y guarda | los datos son válidos | el sistema actualiza el registro y muestra confirmación |
| 3 | el operador intenta cambiar la patente | la nueva patente ya existe en otro camión | el sistema rechaza el cambio con error de duplicado |

**Tareas Técnicas**

- [ ] **T3.1** Implementar `PUT /api/trucks/[id]` — validación + actualización parcial
- [ ] **T3.2** Implementar `GET /api/trucks/[id]` — retorna un camión por ID
- [ ] **T3.3** Crear página `/fleet/[id]/edit` reutilizando `TruckForm`
- [ ] **T3.4** Precargar formulario con datos del camión seleccionado

---

### US-04 — Eliminar un camión

**Historia de Usuario**
> Como operador logístico, quiero poder eliminar un camión de la flota, para mantener el registro actualizado cuando un vehículo se da de baja.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador intenta eliminar un camión | el camión no tiene viajes activos asignados | el sistema solicita confirmación y luego elimina el registro |
| 2 | el operador intenta eliminar un camión | el camión tiene un viaje activo o pendiente | el sistema bloquea la eliminación y muestra: "No se puede eliminar: tiene viajes activos" |

**Tareas Técnicas**

- [ ] **T4.1** Implementar `DELETE /api/trucks/[id]` con verificación de viajes activos
- [ ] **T4.2** Añadir modal de confirmación antes de eliminar
- [ ] **T4.3** Manejo de error HTTP 409 si el camión tiene viajes activos

---

## ÉPICA 2 — Gestión de Solicitudes de Transporte

> El sistema debe permitir registrar y administrar las solicitudes de transporte de ganado de los clientes, con toda la información necesaria para la toma de decisiones del operador.

---

### US-05 — Registrar una solicitud de transporte

**Historia de Usuario**
> Como operador logístico, quiero registrar una nueva solicitud de transporte ingresando los datos del cliente, cantidad de ganado, y puntos de origen y destino, para poder gestionarla y asignarle un vehículo.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador completa el formulario de nueva solicitud | los datos son válidos (cliente, cabezas > 0, origen y destino definidos) | el sistema registra la solicitud con estado "Pendiente" y la muestra en el dashboard |
| 2 | el operador ingresa los puntos de origen y destino | los campos de ubicación son completados | el mapa embebido muestra una vista previa de la ruta y calcula la distancia estimada en Km |
| 3 | el operador intenta guardar | algún campo obligatorio está vacío | el sistema muestra validación inline por campo |

**Tareas Técnicas**

- [ ] **T5.1** Crear tabla `transport_requests` (`id`, `client_name`, `client_phone`, `cattle_count`, `origin_address`, `origin_lat`, `origin_lng`, `destination_address`, `destination_lat`, `destination_lng`, `distance_km`, `status`, `created_at`, `updated_at`)
- [ ] **T5.2** Implementar `POST /api/requests` con validaciones
- [ ] **T5.3** Crear componente `RequestForm` con campos de texto y selector de ubicación en mapa
- [ ] **T5.4** Integrar Leaflet para selección de puntos en mapa y cálculo de distancia (Haversine o API routing)
- [ ] **T5.5** Crear página `/requests/new`

---

### US-06 — Listar solicitudes de transporte

**Historia de Usuario**
> Como operador logístico, quiero ver todas las solicitudes de transporte en un panel central, para tener visibilidad de la demanda y gestionar cada caso.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador accede al dashboard | la página carga | se muestran todas las solicitudes como tarjetas/filas con: cliente, cabezas, origen, destino, distancia y estado |
| 2 | el operador observa el listado | — | las solicitudes están ordenadas por fecha de creación descendente (más recientes primero) |
| 3 | el operador filtra por estado | selecciona "Pendiente", "Asignada" o "Completada" | el listado se filtra dinámicamente sin recargar la página |

**Tareas Técnicas**

- [ ] **T6.1** Implementar `GET /api/requests` con soporte de query param `?status=`
- [ ] **T6.2** Crear componente `RequestCard` con toda la información relevante
- [ ] **T6.3** Implementar filtros de estado en el frontend
- [ ] **T6.4** Mostrar badge visual de estado (Pendiente/Asignada/En tránsito/Completada)

---

### US-07 — Ver detalle de una solicitud

**Historia de Usuario**
> Como operador logístico, quiero ver el detalle completo de una solicitud de transporte, incluyendo el mapa de la ruta, para tomar decisiones de asignación informadas.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador hace clic en una solicitud del listado | — | se abre una vista de detalle con todos los datos, el mapa con la ruta trazada y la distancia calculada |
| 2 | la solicitud ya tiene un camión asignado | el operador ve el detalle | se muestra el camión asignado y el costo de combustible calculado |

**Tareas Técnicas**

- [ ] **T7.1** Implementar `GET /api/requests/[id]`
- [ ] **T7.2** Crear página `/requests/[id]` con mapa Leaflet y polilínea de ruta
- [ ] **T7.3** Mostrar panel lateral con datos de asignación si existe

---

## ÉPICA 3 — Asignación y Cálculo Logístico

> El núcleo del negocio: asignar un camión a una solicitud, calcular el costo de combustible y alertar si la capacidad es insuficiente.

---

### US-08 — Asignar un camión a una solicitud

**Historia de Usuario**
> Como operador logístico, quiero seleccionar y asignar un camión disponible a una solicitud de transporte, para formalizar el viaje y obtener el cálculo de costos.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador abre el panel de asignación de una solicitud | selecciona un camión disponible y confirma | el sistema registra la asignación, cambia el estado de la solicitud a "Asignada" y calcula el costo de combustible |
| 2 | el operador asigna un camión | el camión tiene capacidad suficiente para la cantidad de ganado | el sistema muestra el costo calculado con la fórmula: `Distancia × Consumo × Precio/Litro` |
| 3 | el operador asigna un camión | la cantidad de ganado **excede** la capacidad del camión | el sistema muestra una alerta visual prominente con: cantidad de viajes necesarios y sugerencia de camiones alternativos |
| 4 | el operador asigna un camión | el camión ya está asignado a otro viaje activo | el sistema impide la asignación y muestra: "Este camión ya tiene un viaje activo" |

**Tareas Técnicas**

- [ ] **T8.1** Crear tabla `assignments` (`id`, `request_id FK`, `truck_id FK`, `fuel_cost`, `trips_required`, `fuel_price_per_liter`, `assigned_at`, `status`)
- [ ] **T8.2** Implementar `POST /api/assignments` con lógica completa de validación y cálculo
- [ ] **T8.3** Implementar función `calculateFuelCost(distanceKm, fuelConsumption, fuelPricePerLiter)` en `/lib/calculations.ts`
- [ ] **T8.4** Implementar función `checkCapacity(cattleCount, truckCapacity)` que retorna `{ sufficient, tripsRequired }`
- [ ] **T8.5** Crear componente `AssignmentPanel` con selector de camión y preview de cálculo en tiempo real
- [ ] **T8.6** Crear alerta visual `CapacityWarning` con información de viajes múltiples y camiones sugeridos
- [ ] **T8.7** Al asignar, actualizar estado del camión a "en viaje" y de la solicitud a "Asignada"

---

### US-09 — Calcular costo de combustible dinámicamente

**Historia de Usuario**
> Como operador logístico, quiero ver el costo de combustible calculado automáticamente al seleccionar un camión para una solicitud, para tomar decisiones financieras antes de confirmar el viaje.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador está en el panel de asignación | selecciona un camión del dropdown | el costo de combustible se actualiza en tiempo real sin necesidad de guardar |
| 2 | el operador cambia el precio del combustible (parametrizable) | ingresa un nuevo valor | el cálculo se actualiza inmediatamente en pantalla |
| 3 | el cálculo se muestra | — | se presenta el desglose: distancia (Km) × consumo (L/Km) × precio ($/L) = **costo total** |

**Tareas Técnicas**

- [ ] **T9.1** Implementar cálculo reactivo en el frontend al cambiar selección de camión
- [ ] **T9.2** Hacer el precio de combustible un parámetro editable en la UI (con valor default configurable)
- [ ] **T9.3** Crear componente `FuelCalculator` que muestre el desglose del cálculo
- [ ] **T9.4** Persistir el precio de combustible usado en la tabla `assignments`

---

### US-10 — Configurar precio de combustible

**Historia de Usuario**
> Como operador logístico, quiero poder configurar el precio del combustible por litro en el sistema, para que los cálculos reflejen el precio actual del mercado.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador accede a la configuración | modifica el precio del combustible y guarda | todos los cálculos nuevos usan el precio actualizado |
| 2 | el precio es modificado | — | los cálculos de asignaciones existentes **no se modifican** (precio histórico preservado) |

**Tareas Técnicas**

- [ ] **T10.1** Crear tabla `settings` (`key VARCHAR PK`, `value TEXT`, `updated_at`)
- [ ] **T10.2** Implementar `GET /api/settings` y `PUT /api/settings`
- [ ] **T10.3** Agregar sección de configuración en la UI con campo de precio de combustible

---

## ÉPICA 4 — Dashboard del Operador

> Vista principal del sistema: convergencia de solicitudes, mapa interactivo y acciones rápidas.

---

### US-11 — Panel principal con métricas de resumen

**Historia de Usuario**
> Como operador logístico, quiero ver en el dashboard un resumen de métricas clave del negocio, para tener un estado general de las operaciones de un vistazo.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador accede al dashboard | la página carga | se muestran tarjetas de métricas: solicitudes pendientes, camiones disponibles, viajes en curso y costo total del día |
| 2 | los datos cambian | se actualiza una solicitud o asignación | las métricas se actualizan (ya sea con refetch o en tiempo real) |

**Tareas Técnicas**

- [ ] **T11.1** Implementar `GET /api/stats` que retorne métricas agregadas
- [ ] **T11.2** Crear componente `StatsCards` con las 4 métricas principales
- [ ] **T11.3** Crear página `/dashboard` como página principal del sistema

---

### US-12 — Mapa interactivo con rutas de solicitudes

**Historia de Usuario**
> Como operador logístico, quiero visualizar en un mapa las rutas de las solicitudes activas, para tener una perspectiva geográfica de mis operaciones.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el operador está en el dashboard | la página carga | el mapa muestra marcadores para los puntos de origen y destino de las solicitudes activas |
| 2 | el operador hace clic en un marcador | — | aparece un popup con información de la solicitud (cliente, cabezas, estado) |
| 3 | el operador selecciona una solicitud específica | — | el mapa centra y resalta la ruta de esa solicitud con una polilínea |

**Tareas Técnicas**

- [ ] **T12.1** Integrar Leaflet.js con OpenStreetMap (sin costo de API key)
- [ ] **T12.2** Crear componente `RouteMap` que acepte array de solicitudes y las renderice como marcadores
- [ ] **T12.3** Implementar popup de Leaflet con datos de la solicitud
- [ ] **T12.4** Trazar polilínea entre origen y destino al seleccionar una solicitud
- [ ] **T12.5** Usar `dynamic import` de Next.js para Leaflet (SSR disabled)

---

## ÉPICA 5 — Infraestructura y DevOps

---

### US-13 — Contenedorización completa con Docker

**Historia de Usuario**
> Como desarrollador, quiero poder levantar todo el sistema con un solo comando Docker, para facilitar el desarrollo local y la entrega del proyecto.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | un desarrollador clona el repositorio | ejecuta `docker-compose up --build` | la aplicación Next.js y la base de datos PostgreSQL levantan correctamente sin configuración manual |
| 2 | el sistema levanta | — | la base de datos se inicializa automáticamente con las tablas y datos semilla del `init.sql` |
| 3 | el contenedor de la DB no está listo | la app intenta conectarse | el sistema espera (healthcheck) antes de iniciar la aplicación |

**Tareas Técnicas**

- [ ] **T13.1** Crear `Dockerfile` para la aplicación Next.js (multi-stage build)
- [ ] **T13.2** Crear `docker-compose.yml` con servicios `app` y `db`
- [ ] **T13.3** Crear `init.sql` con DDL de todas las tablas y datos semilla
- [ ] **T13.4** Configurar healthcheck en el servicio `db`
- [ ] **T13.5** Crear `.env.example` con todas las variables de entorno documentadas
- [ ] **T13.6** Configurar volumen persistente para datos de PostgreSQL

---

### US-14 — Documentación técnica completa

**Historia de Usuario**
> Como revisor técnico, quiero encontrar documentación clara sobre la arquitectura, el modelo de datos y cómo correr el proyecto, para evaluar y comprender la solución sin asistencia del autor.

**Criterios de Aceptación**

| # | Dado que... | Cuando... | Entonces... |
|---|-------------|-----------|-------------|
| 1 | el revisor lee el `DOCUMENTACION.md` | — | puede entender la arquitectura general, las decisiones de diseño y las entidades del modelo de datos |
| 2 | el revisor sigue las instrucciones del README | ejecuta los comandos indicados | el sistema levanta correctamente en su entorno local |

**Tareas Técnicas**

- [ ] **T14.1** Generar `DOCUMENTACION.md` con: arquitectura, modelo de datos, endpoints de la API, variables de entorno y guía de ejecución local
- [ ] **T14.2** Generar `README.md` con descripción del proyecto, stack, requisitos y comando de inicio rápido
- [ ] **T14.3** Incluir diagrama de entidades (ERD) en texto/ASCII en la documentación

---

## Resumen del Backlog

| US | Título | Épica | Prioridad |
|----|--------|-------|-----------|
| US-01 | Registrar camión | E1 | Must Have |
| US-02 | Listar flota | E1 | Must Have |
| US-03 | Editar camión | E1 | Should Have |
| US-04 | Eliminar camión | E1 | Should Have |
| US-05 | Registrar solicitud | E2 | Must Have |
| US-06 | Listar solicitudes | E2 | Must Have |
| US-07 | Ver detalle solicitud | E2 | Must Have |
| US-08 | Asignar camión | E3 | Must Have |
| US-09 | Cálculo dinámico combustible | E3 | Must Have |
| US-10 | Configurar precio combustible | E3 | Should Have |
| US-11 | Métricas del dashboard | E4 | Should Have |
| US-12 | Mapa interactivo | E4 | Must Have |
| US-13 | Dockerización | E5 | Must Have |
| US-14 | Documentación técnica | E5 | Must Have |

---

## Prompts utilizados con Claude

> Esta sección documenta los prompts estratégicos utilizados para generar este backlog, como evidencia del proceso de Desarrollo Asistido por IA.

---

### Prompt 1 — Configuración del contexto (custom_instructions)

```
Actúa como Analista de Negocios y Arquitecto de Software Senior especializado en plataformas logísticas.

Trabajarás en el proyecto BoviTrans: un MVP para digitalizar el transporte terrestre de ganado vacuno.

Conocimiento de dominio que debes internalizar:
- Entidades: Solicitud de Transporte, Camión, Asignación, Cliente
- Fórmula central: Costo Combustible = Distancia (Km) × Consumo (L/Km) × Precio por Litro
- Regla de capacidad: si cabezas_solicitadas > capacidad_camion → alerta + calcular Math.ceil(cabezas/capacidad) viajes

Stack tecnológico: Next.js 14 (App Router), PostgreSQL, Docker, Leaflet.js

Mantén este contexto en toda la conversación y úsalo para validar decisiones técnicas.
```

---

### Prompt 2 — Generación de Épicas

```
Basándote en la descripción de BoviTrans y el contexto que tienes, identifica las Épicas principales del proyecto.

Para cada épica incluye:
- ID (E1, E2, ...)
- Nombre descriptivo
- Objetivo de negocio que resuelve
- Prioridad MoSCoW (Must/Should/Could/Won't)

Criterios para definir épicas:
- Deben representar un área funcional completa del sistema
- Deben poder descomponerse en múltiples historias de usuario
- Deben tener valor de negocio independiente
```

---

### Prompt 3 — Generación de Historias de Usuario

```
Para la Épica [nombre], genera todas las Historias de Usuario necesarias.

Por cada historia:
1. Formato: "Como [rol], quiero [acción], para [beneficio]"
2. Criterios de Aceptación en formato Gherkin: "Dado que / Cuando / Entonces"
   - Mínimo 3 escenarios por historia (happy path + edge cases)
3. Tareas Técnicas específicas y accionables
   - Incluye nombre del archivo, endpoint o componente a crear
   - Usa checkboxes markdown [ ]

Roles del sistema: operador logístico, desarrollador, revisor técnico
```

---

### Prompt 4 — Validación de completitud

```
Revisa el backlog generado y verifica:

1. ¿Están cubiertos todos los flujos críticos del negocio?
   - Registro y gestión de flota ✓/✗
   - Registro y gestión de solicitudes ✓/✗
   - Asignación con cálculo de combustible ✓/✗
   - Alerta de capacidad excedida ✓/✗
   - Mapa interactivo con rutas ✓/✗

2. ¿Hay casos edge no cubiertos? Lista los que identifiques.

3. ¿Alguna tarea técnica es demasiado grande y debería dividirse?

Propón ajustes concretos al backlog si encuentras gaps.
```

---

### Prompt 5 — Refinamiento de criterios de aceptación

```
Para la historia de usuario US-08 (Asignar camión a solicitud), que es la más crítica del sistema:

Expande los criterios de aceptación para cubrir:
- El happy path (capacidad suficiente)
- El caso de capacidad insuficiente con sugerencia de viajes múltiples
- El caso de camión ya asignado a otro viaje activo
- El cálculo y visualización del desglose de costo

Asegúrate de que cada criterio sea verificable y no ambiguo.
```
