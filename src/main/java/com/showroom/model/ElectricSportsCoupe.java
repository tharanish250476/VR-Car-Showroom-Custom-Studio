package com.showroom.model;

/** Kept as an alias/subtype for the signature electric coupe model. */
public class ElectricSportsCoupe extends IndianSpecVehicle {
    public ElectricSportsCoupe() {
        super("mercedes-amg-gt", "Mercedes-Benz", "Mercedes-AMG GT 63",
                "Indian-Spec RHD V8 Biturbo Performance Coupe",
                "coupe", "star", 3_00_00_000L,
                6.1, 430, 315, 3.2, 490.0, 45,
                "4.0L V8 Biturbo 4MATIC+ (RHD)");
    }
}
