package com.showroom.service;

import com.showroom.dto.ComparisonDto;
import com.showroom.dto.ComparisonRow;
import com.showroom.dto.QuoteDto;
import com.showroom.model.CarConfiguration;
import com.showroom.model.Priceable;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

/** Compares a customer's build against the Base Commuter preset. */
@Service
public class ComparisonService {

    private final PricingService pricing;
    private final CustomisationService customisation;
    private final PresetService presets;

    public ComparisonService(PricingService pricing, CustomisationService customisation,
                             PresetService presets) {
        this.pricing = pricing;
        this.customisation = customisation;
        this.presets = presets;
    }

    public ComparisonDto compareWithBase(CarConfiguration build) {
        CarConfiguration baseCfg = presets.get(PresetService.BASE);
        baseCfg.setVehicleId(build.getVehicleId());
        QuoteDto base = pricing.quote(baseCfg);
        QuoteDto mine = pricing.quote(build);
        long diff = mine.totalPrice() - base.totalPrice();

        List<ComparisonRow> rows = new ArrayList<>();
        rows.add(new ComparisonRow("Ex-showroom price", base.formattedPrice(), mine.formattedPrice(),
                signedInr(diff)));
        rows.add(new ComparisonRow("0 to 100 km/h", fmt1(base.acceleration0to100()) + " s",
                fmt1(mine.acceleration0to100()) + " s",
                signed(mine.acceleration0to100() - base.acceleration0to100(), 1) + " s"));
        rows.add(new ComparisonRow("Estimated range", base.rangeKm() + " km", mine.rangeKm() + " km",
                signed(mine.rangeKm() - base.rangeKm(), 0) + " km"));
        rows.add(new ComparisonRow("Downforce rating", String.valueOf(base.downforceRating()),
                String.valueOf(mine.downforceRating()),
                signed(mine.downforceRating() - base.downforceRating(), 0)));
        rows.add(new ComparisonRow("Drive mode", base.driveModeLabel(), mine.driveModeLabel(),
                same(baseCfg.getDriveMode() == build.getDriveMode())));
        rows.add(new ComparisonRow("Paint", customisation.requirePaint(baseCfg.getPaintId()).getName(),
                customisation.requirePaint(build.getPaintId()).getName(),
                same(baseCfg.getPaintId().equals(build.getPaintId()))));
        rows.add(new ComparisonRow("Wheels", customisation.requireWheel(baseCfg.getWheelId()).getName(),
                customisation.requireWheel(build.getWheelId()).getName(),
                same(baseCfg.getWheelId().equals(build.getWheelId()))));
        rows.add(flag("Carbon front splitter", baseCfg.isCarbonSplitter(), build.isCarbonSplitter()));
        rows.add(flag("Active rear wing", baseCfg.isActiveRearWing(), build.isActiveRearWing()));
        rows.add(flag("Underglow", baseCfg.isUnderglow(), build.isUnderglow()));
        rows.add(flag("Cabin ambient lighting", baseCfg.isCabinAmbient(), build.isCabinAmbient()));
        rows.add(new ComparisonRow("Lighting colour", baseCfg.getLighting(), build.getLighting(),
                same(baseCfg.getLighting().equals(build.getLighting()))));

        return new ComparisonDto(presets.nameOf(PresetService.BASE), base.totalPrice(),
                mine.totalPrice(), diff, signedInr(diff), rows);
    }

    private static ComparisonRow flag(String label, boolean base, boolean build) {
        return new ComparisonRow(label, base ? "Yes" : "No", build ? "Yes" : "No", same(base == build));
    }

    private static String same(boolean isSame) { return isSame ? "same" : "changed"; }

    private static String fmt1(double v) { return String.format(Locale.ROOT, "%.1f", v); }

    private static String signed(double v, int decimals) {
        String body = String.format(Locale.ROOT, "%." + decimals + "f", Math.abs(v));
        double rounded = Double.parseDouble(body);
        if (rounded == 0) return decimals == 0 ? "0" : body;
        return (v > 0 ? "+" : "-") + body;
    }

    private static String signedInr(long diff) {
        if (diff == 0) return "No price difference";
        return (diff > 0 ? "+" : "-") + Priceable.formatInr(Math.abs(diff));
    }
}
