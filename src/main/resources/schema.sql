CREATE TABLE IF NOT EXISTS vehicles (
    id TEXT PRIMARY KEY,
    brand TEXT,
    name TEXT NOT NULL,
    tagline TEXT,
    body_style TEXT,
    grille_style TEXT,
    drive_side TEXT,
    battery_kwh REAL,
    motor_kw INTEGER,
    top_speed_kmh INTEGER,
    drivetrain TEXT
);
CREATE TABLE IF NOT EXISTS paint_options (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    hex TEXT NOT NULL,
    finish TEXT NOT NULL,
    price_inr INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS wheel_designs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    price_inr INTEGER NOT NULL,
    range_factor REAL,
    downforce_points INTEGER,
    accel_delta_s REAL
);
CREATE TABLE IF NOT EXISTS drive_modes (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    description TEXT,
    accel_factor REAL,
    range_factor REAL,
    downforce_points INTEGER
);
CREATE TABLE IF NOT EXISTS vehicle_prices (
    vehicle_id TEXT NOT NULL,
    item_key TEXT NOT NULL,
    price_inr INTEGER NOT NULL,
    PRIMARY KEY (vehicle_id, item_key),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
);
CREATE TABLE IF NOT EXISTS saved_configurations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    vehicle_id TEXT NOT NULL DEFAULT 'bmw-m4',
    paint_id TEXT NOT NULL,
    wheel_id TEXT NOT NULL,
    drive_mode TEXT NOT NULL,
    carbon_splitter INTEGER NOT NULL,
    active_rear_wing INTEGER NOT NULL,
    underglow INTEGER NOT NULL,
    cabin_ambient INTEGER NOT NULL,
    lighting TEXT NOT NULL,
    total_price_inr INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (paint_id) REFERENCES paint_options(id),
    FOREIGN KEY (wheel_id) REFERENCES wheel_designs(id)
);
CREATE TABLE IF NOT EXISTS customisation_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT NOT NULL,
    price_inr INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_history_session ON customisation_history(session_id, id);
