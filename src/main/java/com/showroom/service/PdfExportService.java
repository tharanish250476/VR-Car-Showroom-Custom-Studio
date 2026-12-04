package com.showroom.service;

import com.showroom.dto.QuoteDto;
import com.showroom.model.CarConfiguration;
import com.showroom.model.PaintOption;
import com.showroom.model.Vehicle;
import com.showroom.model.Wheel;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;

/** Renders a one-page specification sheet for a configuration. */
@Service
public class PdfExportService {

    private final PricingService pricing;
    private final CustomisationService customisation;

    public PdfExportService(PricingService pricing, CustomisationService customisation) {
        this.pricing = pricing;
        this.customisation = customisation;
    }

    public byte[] specificationSheet(CarConfiguration cfg) {
        QuoteDto q = pricing.quote(cfg);
        Vehicle v = pricing.getVehicle(cfg.getVehicleId());
        PaintOption paint = customisation.requirePaint(cfg.getPaintId());
        Wheel wheel = customisation.requireWheel(cfg.getWheelId());

        SimplePdf pdf = new SimplePdf();
        double top = SimplePdf.PAGE_HEIGHT;

        // header band
        pdf.rect(0, top - 110, SimplePdf.PAGE_WIDTH, 110, 0.02, 0.03, 0.06);
        pdf.rect(0, top - 114, SimplePdf.PAGE_WIDTH, 4, 0.10, 0.90, 1.00);
        pdf.text(40, top - 52, true, 24, 1, 1, 1, v.getName() + " - Specification Sheet");
        pdf.text(40, top - 76, false, 11, 0.62, 0.72, 0.82, v.getTagline());
        pdf.text(40, top - 96, false, 10, 0.62, 0.72, 0.82,
                "Generated " + LocalDate.now() + "  |  " + v.getDriveSide());

        double y = top - 146;
        y = section(pdf, y, "Your configuration");
        y = row(pdf, y, "Brand / Model", v.getBrand() + " - " + v.getName());
        y = row(pdf, y, "Steering / Spec", v.getDriveSide());
        y = row(pdf, y, "Body paint", paint.getName() + " (" + paint.getFinish() + ")");
        y = row(pdf, y, "Wheels", wheel.getName());
        y = row(pdf, y, "Drive mode", q.driveModeLabel());
        y = row(pdf, y, "Carbon front splitter", yesNo(cfg.isCarbonSplitter()));
        y = row(pdf, y, "Active rear wing", yesNo(cfg.isActiveRearWing()));
        y = row(pdf, y, "Underglow", yesNo(cfg.isUnderglow()));
        y = row(pdf, y, "Cabin ambient lighting", yesNo(cfg.isCabinAmbient()));
        y = row(pdf, y, "Lighting colour", cfg.getLighting());

        y -= 12;
        y = section(pdf, y, "Performance (simulated)");
        y = row(pdf, y, "0 to 100 km/h", String.format(Locale.ROOT, "%.1f s", q.acceleration0to100()));
        y = row(pdf, y, "Estimated range", q.rangeKm() + " km");
        y = row(pdf, y, "Aerodynamic downforce rating", q.downforceRating() + " / 100");
        y = row(pdf, y, "Top speed", v.getTopSpeedKmh() + " km/h");
        y = row(pdf, y, "Battery", v.getBatteryKwh() + " kWh");
        y = row(pdf, y, "Motor output", v.getMotorKw() + " kW");
        y = row(pdf, y, "Drivetrain", v.driveTrain());

        y -= 12;
        y = section(pdf, y, "Price breakdown (ex-showroom, INR)");
        for (Map.Entry<String, Long> e : q.breakdown().entrySet()) {
            y = row(pdf, y, e.getKey(), rs(com.showroom.model.Priceable.formatInr(e.getValue())));
        }
        pdf.rect(40, y - 6, SimplePdf.PAGE_WIDTH - 80, 1, 0.1, 0.9, 1.0);
        y -= 26;
        pdf.text(40, y, true, 14, 0.02, 0.03, 0.06, "Total ex-showroom price");
        pdf.text(360, y, true, 14, 0.02, 0.03, 0.06, rs(q.formattedPrice()));

        pdf.text(40, 46, false, 8.5, 0.4, 0.45, 0.5, q.disclaimer());
        pdf.text(40, 34, false, 8.5, 0.4, 0.45, 0.5,
                "Student project demonstration. Not an offer of sale.");
        return pdf.build();
    }

    private static double section(SimplePdf pdf, double y, String title) {
        pdf.text(40, y, true, 13, 0.10, 0.35, 0.55, title);
        pdf.rect(40, y - 5, SimplePdf.PAGE_WIDTH - 80, 0.8, 0.75, 0.80, 0.85);
        return y - 24;
    }

    private static double row(SimplePdf pdf, double y, String label, String value) {
        pdf.text(48, y, false, 10.5, 0.30, 0.34, 0.40, label);
        pdf.text(360, y, false, 10.5, 0.05, 0.07, 0.10, value);
        return y - 18;
    }

    private static String yesNo(boolean b) { return b ? "Yes" : "No"; }

    /** Standard PDF fonts have no rupee glyph, so print "Rs." instead. */
    private static String rs(String formatted) { return formatted.replace("\u20B9", "Rs. "); }
}
