package com.showroom.service;

import com.showroom.dto.QuoteDto;
import com.showroom.model.CarConfiguration;
import com.showroom.model.DriveMode;
import com.showroom.model.PaintOption;
import com.showroom.model.Priceable;
import com.showroom.model.Vehicle;
import com.showroom.model.Wheel;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Service;

/** Turns a CarConfiguration into a price and simulated performance figures. */
@Service
public class PricingService {

    public static final String DISCLAIMER =
            "Illustrative simulated values (Indian-Spec RHD), not manufacturer-certified specifications.";

    private static final int SPLITTER_DOWNFORCE = 12;
    private static final int WING_DOWNFORCE = 22;

    private final CustomisationService customisation;
    private final Map<String, Long> featurePrices = new HashMap<>();

    public PricingService(CustomisationService customisation) {
        this.customisation = customisation;
        featurePrices.put("carbonSplitter", 95_000L);
        featurePrices.put("activeRearWing", 145_000L);
        featurePrices.put("underglow", 45_000L);
        featurePrices.put("cabinAmbient", 35_000L);
    }

    public Vehicle getVehicle() {
        return customisation.getVehicles().get(0);
    }

    public Vehicle getVehicle(String vehicleId) {
        return customisation.requireVehicle(vehicleId);
    }

    public Map<String, Long> getFeaturePrices() { return Map.copyOf(featurePrices); }

    public QuoteDto quote(CarConfiguration cfg) {
        customisation.validate(cfg);
        Vehicle vehicle = customisation.requireVehicle(cfg.getVehicleId());
        PaintOption paint = customisation.requirePaint(cfg.getPaintId());
        Wheel wheel = customisation.requireWheel(cfg.getWheelId());
        DriveMode mode = cfg.getDriveMode();

        Map<String, Long> breakdown = new LinkedHashMap<>();
        breakdown.put("Base vehicle (" + vehicle.getName() + ")", vehicle.getPrice());
        breakdown.put("Paint: " + paint.getName(), paint.getPrice());
        breakdown.put("Wheels: " + wheel.getName(), wheel.getPrice());
        if (cfg.isCarbonSplitter()) {
            breakdown.put("Carbon front splitter", featurePrices.get("carbonSplitter"));
        }
        if (cfg.isActiveRearWing()) {
            breakdown.put("Active rear wing", featurePrices.get("activeRearWing"));
        }
        if (cfg.isUnderglow()) {
            breakdown.put("Underglow", featurePrices.get("underglow"));
        }
        if (cfg.isCabinAmbient()) {
            breakdown.put("Cabin ambient lighting", featurePrices.get("cabinAmbient"));
        }

        long total = 0;
        for (long part : breakdown.values()) {
            total += part;
        }

        double accel = vehicle.baseAccelerationSeconds() * mode.getAccelFactor()
                + wheel.getAccelDeltaSeconds();
        accel = Math.max(2.2, Math.round(accel * 10.0) / 10.0);

        double range = vehicle.baseRangeKm() * mode.getRangeFactor() * wheel.getRangeFactor();
        if (cfg.isActiveRearWing()) range *= 0.99;
        if (cfg.isCarbonSplitter()) range *= 0.995;
        if (cfg.isUnderglow()) range *= 0.995;

        int downforce = vehicle.baseDownforcePoints() + wheel.getDownforcePoints()
                + mode.getDownforcePoints();
        if (cfg.isCarbonSplitter()) downforce += SPLITTER_DOWNFORCE;
        if (cfg.isActiveRearWing()) downforce += WING_DOWNFORCE;
        downforce = Math.min(100, downforce);

        return new QuoteDto(total, Priceable.formatInr(total), accel, (int) Math.round(range),
                downforce, mode.getLabel(), breakdown, DISCLAIMER);
    }
}
