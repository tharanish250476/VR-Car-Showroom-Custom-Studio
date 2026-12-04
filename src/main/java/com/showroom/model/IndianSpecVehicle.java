package com.showroom.model;

/** Concrete Indian-spec Right-Hand Drive vehicle model in the showroom catalogue. */
public class IndianSpecVehicle extends Vehicle {
    private final double baseAccelSeconds;
    private final double baseRangeKm;
    private final int baseDownforcePoints;
    private final String drivetrain;

    public IndianSpecVehicle(String id, String brand, String name, String tagline,
                             String bodyStyle, String grilleStyle, long basePriceInr,
                             double batteryKwh, int motorKw, int topSpeedKmh,
                             double baseAccelSeconds, double baseRangeKm,
                             int baseDownforcePoints, String drivetrain) {
        super(id, brand, name, tagline, bodyStyle, grilleStyle, basePriceInr,
                batteryKwh, motorKw, topSpeedKmh);
        this.baseAccelSeconds = baseAccelSeconds;
        this.baseRangeKm = baseRangeKm;
        this.baseDownforcePoints = baseDownforcePoints;
        this.drivetrain = drivetrain;
    }

    @Override
    public double baseAccelerationSeconds() { return baseAccelSeconds; }

    @Override
    public double baseRangeKm() { return baseRangeKm; }

    @Override
    public int baseDownforcePoints() { return baseDownforcePoints; }

    @Override
    public String driveTrain() { return drivetrain; }
}
