package com.showroom.model;

/** Drive modes. Each constant overrides describe(), so the enum is polymorphic. */
public enum DriveMode {
    ECO("Eco", 1.35, 1.00, 0) {
        @Override public String describe() { return "Smooth throttle, maximum range"; }
    },
    SPORT("Sport", 1.00, 0.88, 3) {
        @Override public String describe() { return "Sharper response, balanced range"; }
    },
    TRACK("Track", 0.82, 0.72, 8) {
        @Override public String describe() { return "Full power, aero set for grip"; }
    };

    private final String label;
    private final double accelFactor;
    private final double rangeFactor;
    private final int downforcePoints;

    DriveMode(String label, double accelFactor, double rangeFactor, int downforcePoints) {
        this.label = label;
        this.accelFactor = accelFactor;
        this.rangeFactor = rangeFactor;
        this.downforcePoints = downforcePoints;
    }

    public String getLabel() { return label; }
    public double getAccelFactor() { return accelFactor; }
    public double getRangeFactor() { return rangeFactor; }
    public int getDownforcePoints() { return downforcePoints; }

    public abstract String describe();
}
