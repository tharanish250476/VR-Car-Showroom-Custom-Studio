package com.showroom.service;

import com.showroom.dto.DriveModeInfo;
import com.showroom.dto.OptionsDto;
import com.showroom.dto.VehicleDto;
import com.showroom.exception.InvalidConfigurationException;
import com.showroom.model.CarConfiguration;
import com.showroom.model.ChangeRequest;
import com.showroom.model.DriveMode;
import com.showroom.model.ElectricSportsCoupe;
import com.showroom.model.IndianSpecVehicle;
import com.showroom.model.PaintOption;
import com.showroom.model.Vehicle;
import com.showroom.model.Wheel;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/**
 * Owns the catalogue of Indian-spec RHD vehicles, customisation options and every session's live configuration.
 * <ul>
 *   <li>ArrayList keeps vehicle and option display order.</li>
 *   <li>HashMap gives O(1) lookup by id.</li>
 *   <li>ArrayDeque used as a stack (push/pop) holds each session's undo history.</li>
 *   <li>A FIFO Queue holds incoming change requests until they are processed.</li>
 * </ul>
 */
@Service
public class CustomisationService {

    public static final List<String> LIGHTING_COLOURS = List.of("cyan", "magenta", "amber", "off");
    private static final int MAX_UNDO_DEPTH = 50;
    private static final Pattern SESSION_ID = Pattern.compile("[A-Za-z0-9_-]{1,64}");

    private final List<Vehicle> vehicles = new ArrayList<>();
    private final List<PaintOption> paints = new ArrayList<>();
    private final List<Wheel> wheels = new ArrayList<>();
    private final Map<String, Vehicle> vehicleById = new HashMap<>();
    private final Map<String, PaintOption> paintById = new HashMap<>();
    private final Map<String, Wheel> wheelById = new HashMap<>();

    private static final class SessionState {
        CarConfiguration current = new CarConfiguration();
        final Deque<CarConfiguration> undo = new ArrayDeque<>();
    }

    private final Map<String, SessionState> sessions = new HashMap<>();
    private final Queue<ChangeRequest> requestQueue = new ConcurrentLinkedQueue<>();
    private long processedCount;

    public CustomisationService() {
        // 9 Indian-spec Right-Hand Drive (RHD) models backed by real .glb 3D meshes
        addVehicle(new ElectricSportsCoupe()); // mercedes-amg-gt
        addVehicle(new IndianSpecVehicle("audi-rs-etron", "Audi", "Audi RS e-tron GT",
                "Indian-Spec RHD Quattro Electric Grand Tourer", "sedan", "audi",
                1_95_00_000L, 93.4, 475, 250, 3.3, 480.0, 44, "93.4 kWh Quattro Dual-Motor (RHD)"));
        addVehicle(new IndianSpecVehicle("tata-safari", "Tata", "Tata Safari Accomplished+",
                "Indian-Spec RHD Flagship Kryotec 7-Seater SUV", "suv", "tata",
                27_34_000L, 0.0, 125, 185, 9.8, 760.0, 18, "2.0L Kryotec Turbo Diesel 6AT (RHD)"));
        addVehicle(new IndianSpecVehicle("tata-harrier-ev", "Tata", "Tata Harrier.ev QWD",
                "Indian-Spec RHD Dual-Motor AWD Electric SUV", "suv", "tata",
                28_99_000L, 75.0, 235, 180, 6.3, 622.0, 22, "75 kWh Quad-Wheel-Drive Dual-Motor EV (RHD)"));
        addVehicle(new IndianSpecVehicle("tata-curvv-ev", "Tata", "Tata Curvv.ev Empowered+",
                "Indian-Spec RHD Indigenous Coupe SUV EV", "suv", "tata",
                21_99_000L, 55.0, 123, 160, 8.6, 585.0, 20, "55 kWh Permanent Magnet FWD (RHD)"));
        addVehicle(new IndianSpecVehicle("kia-ev6-gt", "Kia", "Kia EV6 GT Line",
                "Indian-Spec RHD All-Electric Performance Crossover", "suv", "kia",
                65_95_000L, 77.4, 239, 192, 5.2, 708.0, 28, "77.4 kWh Dual-Motor AWD EV (RHD)"));
        addVehicle(new IndianSpecVehicle("hyundai-ioniq5", "Hyundai", "Hyundai Ioniq 5",
                "Indian-Spec RHD 800V Electric Crossover", "hatchback", "hyundai",
                46_05_000L, 72.6, 160, 185, 7.6, 631.0, 22, "72.6 kWh RWD Electric (RHD)"));
        addVehicle(new IndianSpecVehicle("mg-cyberster", "MG", "MG Cyberster",
                "Indian-Spec RHD All-Electric Scissor-Door Roadster", "supercar", "mg",
                74_99_000L, 77.0, 375, 200, 3.2, 580.0, 40, "77 kWh Dual-Motor AWD EV (RHD)"));
        addVehicle(new IndianSpecVehicle("maruti-swift", "Maruti Suzuki", "Maruti Suzuki Swift ZXi+",
                "Indian-Spec RHD City Sport Hatchback", "hatchback", "suzuki",
                9_64_000L, 0.0, 60, 165, 11.2, 780.0, 12, "1.2L Z-Series DualJet FWD (RHD)"));

        addPaint(new PaintOption("obsidian-matte", "Obsidian Matte", "#16171b", "matte", 0));
        addPaint(new PaintOption("cyber-silver", "Cyber Silver Metallic", "#b9c2cf", "metallic", 85_000));
        addPaint(new PaintOption("electric-crimson", "Electric Crimson", "#d3102f", "gloss", 120_000));
        addPaint(new PaintOption("neon-cobalt", "Neon Cobalt", "#1f4dff", "metallic", 120_000));
        addPaint(new PaintOption("pearl-white", "Pearl White", "#f1f1ec", "pearl", 95_000));
        addPaint(new PaintOption("solar-gold", "Solar Gold", "#d9a42a", "metallic", 150_000));
        addPaint(new PaintOption("british-green", "British Racing Green", "#0d3b26", "metallic", 135_000));
        addPaint(new PaintOption("midnight-purple", "Midnight Purple", "#3b125e", "metallic", 145_000));
        addPaint(new PaintOption("frozen-turquoise", "Frozen Turquoise", "#0ea5a4", "matte", 160_000));
        addPaint(new PaintOption("nardo-grey", "Nardo Grey", "#7a808a", "gloss", 110_000));

        addWheel(new Wheel("aero-blade", "Aero Blade",
                "Standard alloy with blade-style spokes", 0, 1.00, 2, 0.00));
        addWheel(new Wheel("forged-split-spoke", "Forged Split-Spoke",
                "Lightweight forged alloy, twin-spoke pattern", 185_000, 0.99, 1, -0.05));
        addWheel(new Wheel("track-carbon", "Track Carbon",
                "Carbon-fibre barrel, lowest unsprung weight", 340_000, 1.02, 4, -0.10));
    }

    private void addVehicle(Vehicle v) {
        vehicles.add(v);
        vehicleById.put(v.getId(), v);
    }

    private void addPaint(PaintOption p) {
        paints.add(p);
        paintById.put(p.getId(), p);
    }

    private void addWheel(Wheel w) {
        wheels.add(w);
        wheelById.put(w.getId(), w);
    }

    /* ---------- catalogue ---------- */

    public List<Vehicle> getVehicles() { return List.copyOf(vehicles); }
    public List<PaintOption> getPaints() { return List.copyOf(paints); }
    public List<Wheel> getWheels() { return List.copyOf(wheels); }

    public Vehicle requireVehicle(String id) {
        Vehicle v = vehicleById.get(id);
        if (v == null) {
            throw new InvalidConfigurationException("Unknown vehicle model: " + id);
        }
        return v;
    }

    public PaintOption requirePaint(String id) {
        PaintOption p = paintById.get(id);
        if (p == null) {
            throw new InvalidConfigurationException("Unknown paint: " + id);
        }
        return p;
    }

    public Wheel requireWheel(String id) {
        Wheel w = wheelById.get(id);
        if (w == null) {
            throw new InvalidConfigurationException("Unknown wheel design: " + id);
        }
        return w;
    }

    /** Throws if any part of the configuration refers to something that does not exist. */
    public void validate(CarConfiguration cfg) {
        requireVehicle(cfg.getVehicleId());
        requirePaint(cfg.getPaintId());
        requireWheel(cfg.getWheelId());
        if (cfg.getDriveMode() == null) {
            throw new InvalidConfigurationException("Drive mode is required");
        }
        if (!LIGHTING_COLOURS.contains(cfg.getLighting())) {
            throw new InvalidConfigurationException("Unknown lighting colour: " + cfg.getLighting());
        }
    }

    public OptionsDto options(Map<String, Long> featurePrices) {
        List<VehicleDto> vehicleDtos = new ArrayList<>();
        for (Vehicle v : vehicles) {
            vehicleDtos.add(VehicleDto.from(v));
        }
        List<DriveModeInfo> modes = new ArrayList<>();
        for (DriveMode m : DriveMode.values()) {
            modes.add(new DriveModeInfo(m.name(), m.getLabel(), m.describe()));
        }
        return new OptionsDto(vehicleDtos, getPaints(), getWheels(), modes, LIGHTING_COLOURS, featurePrices);
    }

    /* ---------- applying one option ---------- */

    /** Returns a modified copy of cfg. Option names match the JSON field names. */
    public CarConfiguration applyOption(CarConfiguration cfg, String option, String value) {
        if (option == null || value == null) {
            throw new InvalidConfigurationException("Both option and value are required");
        }
        CarConfiguration next = cfg.copy();
        switch (option) {
            case "vehicle" -> next.setVehicleId(value);
            case "paint" -> next.setPaintId(value);
            case "wheel" -> next.setWheelId(value);
            case "driveMode" -> {
                try {
                    next.setDriveMode(DriveMode.valueOf(value.toUpperCase()));
                } catch (IllegalArgumentException e) {
                    throw new InvalidConfigurationException("Unknown drive mode: " + value);
                }
            }
            case "carbonSplitter" -> next.setCarbonSplitter(parseBoolean(value));
            case "activeRearWing" -> next.setActiveRearWing(parseBoolean(value));
            case "underglow" -> next.setUnderglow(parseBoolean(value));
            case "cabinAmbient" -> next.setCabinAmbient(parseBoolean(value));
            case "lighting" -> next.setLighting(value);
            default -> throw new InvalidConfigurationException("Unknown option: " + option);
        }
        validate(next);
        return next;
    }

    private static boolean parseBoolean(String v) {
        if ("true".equalsIgnoreCase(v)) return true;
        if ("false".equalsIgnoreCase(v)) return false;
        throw new InvalidConfigurationException("Expected true or false but got: " + v);
    }

    /* ---------- sessions, queue and undo ---------- */

    private static void checkSessionId(String id) {
        if (id == null || !SESSION_ID.matcher(id).matches()) {
            throw new InvalidConfigurationException("Invalid session id");
        }
    }

    public synchronized CarConfiguration current(String sessionId) {
        checkSessionId(sessionId);
        return sessions.computeIfAbsent(sessionId, k -> new SessionState()).current.copy();
    }

    public synchronized int undoDepth(String sessionId) {
        checkSessionId(sessionId);
        return sessions.computeIfAbsent(sessionId, k -> new SessionState()).undo.size();
    }

    /** Puts the request in the queue, drains the queue in FIFO order, and returns this request's result. */
    public CarConfiguration submit(ChangeRequest request) {
        checkSessionId(request.getSessionId());
        requestQueue.add(request);
        drainQueue();
        if (request.getError() != null) {
            throw request.getError();
        }
        return request.getResult();
    }

    private synchronized void drainQueue() {
        ChangeRequest next;
        while ((next = requestQueue.poll()) != null) {
            try {
                process(next);
            } catch (RuntimeException e) {
                next.fail(e);
            }
            processedCount++;
        }
    }

    private void process(ChangeRequest r) {
        SessionState st = sessions.computeIfAbsent(r.getSessionId(), k -> new SessionState());
        CarConfiguration next = (r.getReplacement() != null)
                ? r.getReplacement().copy()
                : applyOption(st.current, r.getOption(), r.getValue());
        validate(next);
        if (next.equals(st.current)) {          // nothing changed, so nothing to undo
            r.complete(st.current.copy());
            return;
        }
        st.undo.push(st.current.copy());        // stack push
        while (st.undo.size() > MAX_UNDO_DEPTH) {
            st.undo.removeLast();               // drop the oldest entry
        }
        st.current = next;
        r.complete(next.copy());
    }

    /** Pops the most recent configuration off the undo stack. */
    public synchronized CarConfiguration undo(String sessionId) {
        checkSessionId(sessionId);
        SessionState st = sessions.computeIfAbsent(sessionId, k -> new SessionState());
        if (st.undo.isEmpty()) {
            throw new InvalidConfigurationException("Nothing to undo");
        }
        st.current = st.undo.pop();             // stack pop
        return st.current.copy();
    }

    public synchronized long getProcessedCount() { return processedCount; }
    public int getPendingCount() { return requestQueue.size(); }
}
