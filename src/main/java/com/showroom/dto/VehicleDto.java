package com.showroom.dto;

import com.showroom.model.Priceable;
import com.showroom.model.Vehicle;

public record VehicleDto(
        String id,
        String brand,
        String name,
        String tagline,
        String bodyStyle,
        String grilleStyle,
        String driveSide,
        long basePrice,
        String formattedBasePrice,
        double batteryKwh,
        int motorKw,
        int topSpeedKmh,
        String driveTrain) {

    public static VehicleDto from(Vehicle v) {
        return new VehicleDto(
                v.getId(),
                v.getBrand(),
                v.getName(),
                v.getTagline(),
                v.getBodyStyle(),
                v.getGrilleStyle(),
                v.getDriveSide(),
                v.getPrice(),
                Priceable.formatInr(v.getPrice()),
                v.getBatteryKwh(),
                v.getMotorKw(),
                v.getTopSpeedKmh(),
                v.driveTrain());
    }
}
