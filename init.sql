-- =============================================================
-- BoviTrans MVP — Inicialización de Base de Datos
-- PostgreSQL 15+
-- =============================================================

-- Extensión para UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================
-- TABLA: settings
-- Parámetros globales del sistema (precio de combustible, etc.)
-- =============================================================
CREATE TABLE IF NOT EXISTS settings (
    key         VARCHAR(100) PRIMARY KEY,
    value       TEXT         NOT NULL,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- =============================================================
-- TABLA: trucks
-- Flota de camiones del operador logístico
-- =============================================================
CREATE TABLE IF NOT EXISTS trucks (
    id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    license_plate    VARCHAR(20)  NOT NULL UNIQUE,
    max_capacity     INT          NOT NULL CHECK (max_capacity > 0),
    fuel_consumption DECIMAL(6,2) NOT NULL CHECK (fuel_consumption > 0),  -- L/Km
    status           VARCHAR(20)  NOT NULL DEFAULT 'available'
                                  CHECK (status IN ('available', 'on_trip', 'maintenance', 'inactive')),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Índice para búsquedas frecuentes por estado
CREATE INDEX IF NOT EXISTS idx_trucks_status ON trucks(status);

-- =============================================================
-- TABLA: transport_requests
-- Solicitudes de traslado de ganado de los clientes
-- =============================================================
CREATE TABLE IF NOT EXISTS transport_requests (
    id                   UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    client_name          VARCHAR(150)  NOT NULL,
    client_phone         VARCHAR(30),
    cattle_count         INT           NOT NULL CHECK (cattle_count > 0),
    origin_address       TEXT          NOT NULL,
    origin_lat           DECIMAL(10,7) NOT NULL,
    origin_lng           DECIMAL(10,7) NOT NULL,
    destination_address  TEXT          NOT NULL,
    destination_lat      DECIMAL(10,7) NOT NULL,
    destination_lng      DECIMAL(10,7) NOT NULL,
    distance_km          DECIMAL(10,2),           -- Calculado al crear la solicitud
    status               VARCHAR(20)   NOT NULL DEFAULT 'pending'
                                       CHECK (status IN ('pending', 'assigned', 'in_transit', 'completed', 'cancelled')),
    notes                TEXT,
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Índices para filtros frecuentes
CREATE INDEX IF NOT EXISTS idx_requests_status     ON transport_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_created_at ON transport_requests(created_at DESC);

-- =============================================================
-- TABLA: assignments
-- Asignación de un camión a una solicitud de transporte
-- Contiene el cálculo de costo de combustible al momento de asignar
-- =============================================================
CREATE TABLE IF NOT EXISTS assignments (
    id                   UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id           UUID          NOT NULL REFERENCES transport_requests(id) ON DELETE RESTRICT,
    truck_id             UUID          NOT NULL REFERENCES trucks(id) ON DELETE RESTRICT,
    fuel_price_per_liter DECIMAL(8,2)  NOT NULL CHECK (fuel_price_per_liter > 0),
    fuel_cost_total      DECIMAL(12,2) NOT NULL,    -- Distancia × Consumo × Precio
    trips_required       INT           NOT NULL DEFAULT 1 CHECK (trips_required >= 1),
    capacity_warning     BOOLEAN       NOT NULL DEFAULT FALSE,
    status               VARCHAR(20)   NOT NULL DEFAULT 'active'
                                       CHECK (status IN ('active', 'completed', 'cancelled')),
    assigned_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    -- Una solicitud solo puede tener una asignación activa a la vez
    CONSTRAINT uq_active_assignment UNIQUE (request_id, status)
        DEFERRABLE INITIALLY DEFERRED
);

-- Índices para joins frecuentes
CREATE INDEX IF NOT EXISTS idx_assignments_request_id ON assignments(request_id);
CREATE INDEX IF NOT EXISTS idx_assignments_truck_id   ON assignments(truck_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status     ON assignments(status);

-- =============================================================
-- FUNCIÓN: Actualizar updated_at automáticamente
-- =============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers para updated_at
CREATE TRIGGER trg_trucks_updated_at
    BEFORE UPDATE ON trucks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_requests_updated_at
    BEFORE UPDATE ON transport_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_assignments_updated_at
    BEFORE UPDATE ON assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_settings_updated_at
    BEFORE UPDATE ON settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================================
-- DATOS SEMILLA — Settings
-- =============================================================
INSERT INTO settings (key, value) VALUES
    ('fuel_price_per_liter', '1850'),   -- Precio en guaraníes (PYG) por litro
    ('app_currency',         'PYG'),
    ('app_name',             'BoviTrans');

-- =============================================================
-- DATOS SEMILLA — Camiones
-- =============================================================
INSERT INTO trucks (id, license_plate, max_capacity, fuel_consumption, status) VALUES
    (gen_random_uuid(), 'BCD-123', 30, 0.35, 'available'),   -- Camión mediano
    (gen_random_uuid(), 'XYZ-456', 50, 0.45, 'available'),   -- Camión grande
    (gen_random_uuid(), 'MNO-789', 20, 0.28, 'available'),   -- Camión chico
    (gen_random_uuid(), 'PQR-321', 40, 0.40, 'maintenance'), -- En mantenimiento
    (gen_random_uuid(), 'STU-654', 60, 0.52, 'available');   -- Camión extra grande

-- =============================================================
-- DATOS SEMILLA — Solicitudes de Transporte
-- Coordenadas reales de localidades de Paraguay
-- =============================================================
INSERT INTO transport_requests (
    id, client_name, client_phone, cattle_count,
    origin_address, origin_lat, origin_lng,
    destination_address, destination_lat, destination_lng,
    distance_km, status
) VALUES
    (
        gen_random_uuid(),
        'Estancia Don Miguel S.A.', '+595 981 123456',
        25,
        'Concepción, Paraguay',       -23.4069, -57.4344,
        'Asunción, Paraguay',         -25.2867, -57.6470,
        230.50, 'pending'
    ),
    (
        gen_random_uuid(),
        'Agropecuaria Los Andes', '+595 982 654321',
        55,
        'Ciudad del Este, Paraguay',  -25.5097, -54.6119,
        'Encarnación, Paraguay',      -27.3364, -55.8675,
        320.80, 'pending'
    ),
    (
        gen_random_uuid(),
        'Ganadería Mbareté', '+595 983 789012',
        18,
        'Filadelfia, Paraguay',       -22.3440, -60.0320,
        'Pilar, Paraguay',            -26.8578, -58.3019,
        480.00, 'assigned'
    );
