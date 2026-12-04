package com.showroom.model;

/** A selectable wheel design with its simulated effect on the car. */
public class Wheel implements Priceable {
    private final String id;
    private final String name;
    private final String description;
    private final long price;
    private final double rangeFactor;
    private final int downforcePoints;
    private final double accelDeltaSeconds;

    public Wheel(String id, String name, String description, long price,
                 double rangeFactor, int downforcePoints, double accelDeltaSeconds) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.price = price;
        this.rangeFactor = rangeFactor;
        this.downforcePoints = downforcePoints;
        this.accelDeltaSeconds = accelDeltaSeconds;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    @Override public long getPrice() { return price; }
    public double getRangeFactor() { return rangeFactor; }
    public int getDownforcePoints() { return downforcePoints; }
    public double getAccelDeltaSeconds() { return accelDeltaSeconds; }
}
