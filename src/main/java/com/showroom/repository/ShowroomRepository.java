package com.showroom.repository;

import com.showroom.dto.HistoryEntryDto;
import com.showroom.dto.SavedConfigDto;
import com.showroom.exception.PersistenceException;
import com.showroom.model.CarConfiguration;
import com.showroom.model.DriveMode;
import com.showroom.model.PaintOption;
import com.showroom.model.Priceable;
import com.showroom.model.Vehicle;
import com.showroom.model.Wheel;
import com.showroom.service.CustomisationService;
import com.showroom.service.PricingService;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;

/**
 * All SQLite access. The database file and tables are created automatically on start-up,
 * and the catalogue tables are refreshed from the Java services so both always agree.
 */
@Repository
public class ShowroomRepository {

    private static final Set<String> COUNTABLE = Set.of(
            "vehicles", "paint_options", "wheel_designs", "drive_modes",
            "vehicle_prices", "saved_configurations", "customisation_history");

    private final String url;

    public ShowroomRepository(@Value("${showroom.db.path:showroom.db}") String dbPath,
                              CustomisationService customisation,
                              PricingService pricing) {
        this.url = "jdbc:sqlite:" + dbPath;
        createSchema();
        seedCatalogue(customisation, pricing);
    }

    private Connection open() throws SQLException {
        Connection c = DriverManager.getConnection(url);
        try (Statement s = c.createStatement()) {
            s.execute("PRAGMA foreign_keys = ON");
            s.execute("PRAGMA busy_timeout = 5000");
        }
        return c;
    }

    /* ---------- schema and seed ---------- */

    private void createSchema() {
        String script;
        try (InputStream in = getClass().getResourceAsStream("/schema.sql")) {
            if (in == null) {
                throw new IllegalStateException("schema.sql missing from classpath");
            }
            script = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new PersistenceException("Could not read schema.sql", e);
        }
        try (Connection c = open(); Statement st = c.createStatement()) {
            for (String sql : script.split(";")) {
                if (!sql.isBlank()) {
                    st.execute(sql.trim());
                }
            }
            ensureColumn(c, "vehicles", "brand", "TEXT");
            ensureColumn(c, "vehicles", "body_style", "TEXT");
            ensureColumn(c, "vehicles", "grille_style", "TEXT");
            ensureColumn(c, "vehicles", "drive_side", "TEXT");
            ensureColumn(c, "saved_configurations", "vehicle_id", "TEXT NOT NULL DEFAULT 'mercedes-amg-gt'");
        } catch (SQLException e) {
            throw new PersistenceException("Could not create database schema", e);
        }
    }

    private static void ensureColumn(Connection c, String table, String column, String definition) throws SQLException {
        boolean found = false;
        try (Statement st = c.createStatement();
             ResultSet rs = st.executeQuery("PRAGMA table_info(" + table + ")")) {
            while (rs.next()) {
                if (column.equalsIgnoreCase(rs.getString("name"))) {
                    found = true;
                    break;
                }
            }
        }
        if (!found) {
            try (Statement st = c.createStatement()) {
                st.execute("ALTER TABLE " + table + " ADD COLUMN " + column + " " + definition);
            }
        }
    }

    private void seedCatalogue(CustomisationService customisation, PricingService pricing) {
        try (Connection c = open()) {
            c.setAutoCommit(false);
            String placeholders = String.join(",", java.util.Collections.nCopies(customisation.getVehicles().size(), "?"));
            try (PreparedStatement delPrices = c.prepareStatement(
                    "DELETE FROM vehicle_prices WHERE vehicle_id NOT IN (" + placeholders + ")");
                 PreparedStatement delVeh = c.prepareStatement(
                         "DELETE FROM vehicles WHERE id NOT IN (" + placeholders + ")")) {
                int idx = 1;
                for (Vehicle v : customisation.getVehicles()) {
                    delPrices.setString(idx, v.getId());
                    delVeh.setString(idx, v.getId());
                    idx++;
                }
                delPrices.executeUpdate();
                delVeh.executeUpdate();
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "INSERT INTO vehicles(id,brand,name,tagline,body_style,grille_style,drive_side,battery_kwh,motor_kw,top_speed_kmh,drivetrain) "
                            + "VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET brand=excluded.brand, "
                            + "name=excluded.name, tagline=excluded.tagline, body_style=excluded.body_style, "
                            + "grille_style=excluded.grille_style, drive_side=excluded.drive_side, "
                            + "battery_kwh=excluded.battery_kwh, motor_kw=excluded.motor_kw, "
                            + "top_speed_kmh=excluded.top_speed_kmh, drivetrain=excluded.drivetrain")) {
                for (Vehicle v : customisation.getVehicles()) {
                    ps.setString(1, v.getId());
                    ps.setString(2, v.getBrand());
                    ps.setString(3, v.getName());
                    ps.setString(4, v.getTagline());
                    ps.setString(5, v.getBodyStyle());
                    ps.setString(6, v.getGrilleStyle());
                    ps.setString(7, v.getDriveSide());
                    ps.setDouble(8, v.getBatteryKwh());
                    ps.setInt(9, v.getMotorKw());
                    ps.setInt(10, v.getTopSpeedKmh());
                    ps.setString(11, v.driveTrain());
                    ps.executeUpdate();
                }
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "INSERT INTO paint_options(id,name,hex,finish,price_inr) VALUES(?,?,?,?,?) "
                            + "ON CONFLICT(id) DO UPDATE SET name=excluded.name, hex=excluded.hex, "
                            + "finish=excluded.finish, price_inr=excluded.price_inr")) {
                for (PaintOption p : customisation.getPaints()) {
                    ps.setString(1, p.getId());
                    ps.setString(2, p.getName());
                    ps.setString(3, p.getHex());
                    ps.setString(4, p.getFinish());
                    ps.setLong(5, p.getPrice());
                    ps.executeUpdate();
                }
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "INSERT INTO wheel_designs(id,name,description,price_inr,range_factor,downforce_points,accel_delta_s) "
                            + "VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, "
                            + "description=excluded.description, price_inr=excluded.price_inr, "
                            + "range_factor=excluded.range_factor, downforce_points=excluded.downforce_points, "
                            + "accel_delta_s=excluded.accel_delta_s")) {
                for (Wheel w : customisation.getWheels()) {
                    ps.setString(1, w.getId());
                    ps.setString(2, w.getName());
                    ps.setString(3, w.getDescription());
                    ps.setLong(4, w.getPrice());
                    ps.setDouble(5, w.getRangeFactor());
                    ps.setInt(6, w.getDownforcePoints());
                    ps.setDouble(7, w.getAccelDeltaSeconds());
                    ps.executeUpdate();
                }
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "INSERT INTO drive_modes(id,label,description,accel_factor,range_factor,downforce_points) "
                            + "VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET label=excluded.label, "
                            + "description=excluded.description, accel_factor=excluded.accel_factor, "
                            + "range_factor=excluded.range_factor, downforce_points=excluded.downforce_points")) {
                for (DriveMode m : DriveMode.values()) {
                    ps.setString(1, m.name());
                    ps.setString(2, m.getLabel());
                    ps.setString(3, m.describe());
                    ps.setDouble(4, m.getAccelFactor());
                    ps.setDouble(5, m.getRangeFactor());
                    ps.setInt(6, m.getDownforcePoints());
                    ps.executeUpdate();
                }
            }
            try (PreparedStatement ps = c.prepareStatement(
                    "INSERT INTO vehicle_prices(vehicle_id,item_key,price_inr) VALUES(?,?,?) "
                            + "ON CONFLICT(vehicle_id,item_key) DO UPDATE SET price_inr=excluded.price_inr")) {
                for (Vehicle v : customisation.getVehicles()) {
                    ps.setString(1, v.getId());
                    ps.setString(2, "base");
                    ps.setLong(3, v.getPrice());
                    ps.executeUpdate();
                }
                Vehicle primary = pricing.getVehicle();
                for (Map.Entry<String, Long> e : pricing.getFeaturePrices().entrySet()) {
                    ps.setString(1, primary.getId());
                    ps.setString(2, e.getKey());
                    ps.setLong(3, e.getValue());
                    ps.executeUpdate();
                }
            }
            c.commit();
        } catch (SQLException e) {
            throw new PersistenceException("Could not seed catalogue tables", e);
        }
    }

    /* ---------- saved configurations ---------- */

    public SavedConfigDto saveConfiguration(String name, CarConfiguration cfg, long totalPrice) {
        String sql = "INSERT INTO saved_configurations(name,vehicle_id,paint_id,wheel_id,drive_mode,carbon_splitter,"
                + "active_rear_wing,underglow,cabin_ambient,lighting,total_price_inr) VALUES(?,?,?,?,?,?,?,?,?,?,?)";
        try (Connection c = open()) {
            long id;
            try (PreparedStatement ps = c.prepareStatement(sql)) {
                ps.setString(1, name);
                ps.setString(2, cfg.getVehicleId());
                ps.setString(3, cfg.getPaintId());
                ps.setString(4, cfg.getWheelId());
                ps.setString(5, cfg.getDriveMode().name());
                ps.setInt(6, cfg.isCarbonSplitter() ? 1 : 0);
                ps.setInt(7, cfg.isActiveRearWing() ? 1 : 0);
                ps.setInt(8, cfg.isUnderglow() ? 1 : 0);
                ps.setInt(9, cfg.isCabinAmbient() ? 1 : 0);
                ps.setString(10, cfg.getLighting());
                ps.setLong(11, totalPrice);
                ps.executeUpdate();
            }
            try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery("SELECT last_insert_rowid()")) {
                rs.next();
                id = rs.getLong(1);
            }
            return findSaved(c, id).orElseThrow(() ->
                    new PersistenceException("Saved row could not be read back", null));
        } catch (SQLException e) {
            throw new PersistenceException("Could not save configuration", e);
        }
    }

    public List<SavedConfigDto> findAllSaved() {
        String sql = SAVED_SELECT + " ORDER BY id DESC LIMIT 50";
        List<SavedConfigDto> out = new ArrayList<>();
        try (Connection c = open(); Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            while (rs.next()) {
                out.add(mapSaved(rs));
            }
        } catch (SQLException e) {
            throw new PersistenceException("Could not list saved configurations", e);
        }
        return out;
    }

    public Optional<SavedConfigDto> findSaved(long id) {
        try (Connection c = open()) {
            return findSaved(c, id);
        } catch (SQLException e) {
            throw new PersistenceException("Could not read saved configuration", e);
        }
    }

    private Optional<SavedConfigDto> findSaved(Connection c, long id) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(SAVED_SELECT + " WHERE id = ?")) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapSaved(rs)) : Optional.empty();
            }
        }
    }

    public boolean deleteSaved(long id) {
        try (Connection c = open();
             PreparedStatement ps = c.prepareStatement("DELETE FROM saved_configurations WHERE id = ?")) {
            ps.setLong(1, id);
            return ps.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new PersistenceException("Could not delete saved configuration", e);
        }
    }

    private static final String SAVED_SELECT =
            "SELECT id,name,vehicle_id,paint_id,wheel_id,drive_mode,carbon_splitter,active_rear_wing,underglow,"
                    + "cabin_ambient,lighting,total_price_inr,created_at FROM saved_configurations";

    private static SavedConfigDto mapSaved(ResultSet rs) throws SQLException {
        CarConfiguration cfg = new CarConfiguration();
        String vid = rs.getString("vehicle_id");
        if (vid != null && !vid.isBlank()) cfg.setVehicleId(vid);
        cfg.setPaintId(rs.getString("paint_id"));
        cfg.setWheelId(rs.getString("wheel_id"));
        cfg.setDriveMode(DriveMode.valueOf(rs.getString("drive_mode")));
        cfg.setCarbonSplitter(rs.getInt("carbon_splitter") == 1);
        cfg.setActiveRearWing(rs.getInt("active_rear_wing") == 1);
        cfg.setUnderglow(rs.getInt("underglow") == 1);
        cfg.setCabinAmbient(rs.getInt("cabin_ambient") == 1);
        cfg.setLighting(rs.getString("lighting"));
        long price = rs.getLong("total_price_inr");
        return new SavedConfigDto(rs.getLong("id"), rs.getString("name"), cfg, price,
                Priceable.formatInr(price), rs.getString("created_at"));
    }

    /* ---------- customisation history ---------- */

    public void addHistory(String sessionId, String action, String detail, long priceInr) {
        try (Connection c = open();
             PreparedStatement ps = c.prepareStatement(
                     "INSERT INTO customisation_history(session_id,action,detail,price_inr) VALUES(?,?,?,?)")) {
            ps.setString(1, sessionId);
            ps.setString(2, action);
            ps.setString(3, detail);
            ps.setLong(4, priceInr);
            ps.executeUpdate();
        } catch (SQLException e) {
            throw new PersistenceException("Could not write history", e);
        }
    }

    public List<HistoryEntryDto> recentHistory(String sessionId, int limit) {
        List<HistoryEntryDto> out = new ArrayList<>();
        try (Connection c = open();
             PreparedStatement ps = c.prepareStatement(
                     "SELECT id,action,detail,price_inr,created_at FROM customisation_history "
                             + "WHERE session_id = ? ORDER BY id DESC LIMIT ?")) {
            ps.setString(1, sessionId);
            ps.setInt(2, limit);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    out.add(new HistoryEntryDto(rs.getLong("id"), rs.getString("action"),
                            rs.getString("detail"), rs.getLong("price_inr"), rs.getString("created_at")));
                }
            }
        } catch (SQLException e) {
            throw new PersistenceException("Could not read history", e);
        }
        return out;
    }

    /** Row count of a known table, used by the status endpoint to prove the tables are populated. */
    public long countRows(String table) {
        if (!COUNTABLE.contains(table)) {
            throw new IllegalArgumentException("Unknown table: " + table);
        }
        try (Connection c = open(); Statement st = c.createStatement();
             ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM " + table)) {
            rs.next();
            return rs.getLong(1);
        } catch (SQLException e) {
            throw new PersistenceException("Could not count rows", e);
        }
    }
}
