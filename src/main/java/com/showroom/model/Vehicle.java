package com.showroom.model;

/** Abstract base for every Indian-spec (Right-Hand Drive) vehicle the showroom can display. */
public abstract class Vehicle implements Priceable {
    public static final String INDIAN_RHD = "Right-Hand Drive (Indian Spec)";

    private final String id;
    private final String brand;
    private final String name;
    private final String tagline;
    private final String bodyStyle;
    private final String grilleStyle;
    private final long basePrice;
    private final double batteryKwh;
    private final int motorKw;
    private final int topSpeedKmh;

    protected Vehicle(String id, String brand, String name, String tagline,
                      String bodyStyle, String grilleStyle, long basePrice,
                      double batteryKwh, int motorKw, int topSpeedKmh) {
        this.id = id;
        this.brand = brand;
        this.name = name;
        this.tagline = tagline;
        this.bodyStyle = bodyStyle;
        this.grilleStyle = grilleStyle;
        this.basePrice = basePrice;
        this.batteryKwh = batteryKwh;
        this.motorKw = motorKw;
        this.topSpeedKmh = topSpeedKmh;
    }

    public String getId() { return id; }
    public String getBrand() { return brand; }
    public String getName() { return name; }
    public String getTagline() { return tagline; }
    public String getBodyStyle() { return bodyStyle; }
    public String getGrilleStyle() { return grilleStyle; }
    public String getDriveSide() { return INDIAN_RHD; }
    public double getBatteryKwh() { return batteryKwh; }
    public int getMotorKw() { return motorKw; }
    public int getTopSpeedKmh() { return topSpeedKmh; }

    @Override
    public long getPrice() { return basePrice; }

    /** Each vehicle supplies its own simulated base figures. */
    public abstract double baseAccelerationSeconds();
    public abstract double baseRangeKm();
    public abstract int baseDownforcePoints();
    public abstract String driveTrain();
}
