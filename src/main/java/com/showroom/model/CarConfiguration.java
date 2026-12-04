package com.showroom.model;

import java.util.Objects;

/** One customer build. A plain bean so Jackson can read and write it. */
public class CarConfiguration {
    private String vehicleId = "mercedes-amg-gt";
    private String paintId = "cyber-silver";
    private String wheelId = "aero-blade";
    private DriveMode driveMode = DriveMode.SPORT;
    private boolean carbonSplitter;
    private boolean activeRearWing;
    private boolean underglow;
    private boolean cabinAmbient;
    private String lighting = "cyan";

    public CarConfiguration() { }

    public CarConfiguration copy() {
        CarConfiguration c = new CarConfiguration();
        c.vehicleId = vehicleId;
        c.paintId = paintId;
        c.wheelId = wheelId;
        c.driveMode = driveMode;
        c.carbonSplitter = carbonSplitter;
        c.activeRearWing = activeRearWing;
        c.underglow = underglow;
        c.cabinAmbient = cabinAmbient;
        c.lighting = lighting;
        return c;
    }

    public String getVehicleId() { return vehicleId; }
    public void setVehicleId(String vehicleId) { this.vehicleId = vehicleId; }
    public String getPaintId() { return paintId; }
    public void setPaintId(String paintId) { this.paintId = paintId; }
    public String getWheelId() { return wheelId; }
    public void setWheelId(String wheelId) { this.wheelId = wheelId; }
    public DriveMode getDriveMode() { return driveMode; }
    public void setDriveMode(DriveMode driveMode) { this.driveMode = driveMode; }
    public boolean isCarbonSplitter() { return carbonSplitter; }
    public void setCarbonSplitter(boolean carbonSplitter) { this.carbonSplitter = carbonSplitter; }
    public boolean isActiveRearWing() { return activeRearWing; }
    public void setActiveRearWing(boolean activeRearWing) { this.activeRearWing = activeRearWing; }
    public boolean isUnderglow() { return underglow; }
    public void setUnderglow(boolean underglow) { this.underglow = underglow; }
    public boolean isCabinAmbient() { return cabinAmbient; }
    public void setCabinAmbient(boolean cabinAmbient) { this.cabinAmbient = cabinAmbient; }
    public String getLighting() { return lighting; }
    public void setLighting(String lighting) { this.lighting = lighting; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof CarConfiguration)) return false;
        CarConfiguration c = (CarConfiguration) o;
        return carbonSplitter == c.carbonSplitter && activeRearWing == c.activeRearWing
                && underglow == c.underglow && cabinAmbient == c.cabinAmbient
                && Objects.equals(vehicleId, c.vehicleId)
                && Objects.equals(paintId, c.paintId) && Objects.equals(wheelId, c.wheelId)
                && driveMode == c.driveMode && Objects.equals(lighting, c.lighting);
    }

    @Override
    public int hashCode() {
        return Objects.hash(vehicleId, paintId, wheelId, driveMode, carbonSplitter, activeRearWing,
                underglow, cabinAmbient, lighting);
    }
}
