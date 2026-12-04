package com.showroom.dto;

import com.showroom.model.CarConfiguration;

public record SavedConfigDto(
        long id,
        String name,
        CarConfiguration config,
        long totalPrice,
        String formattedPrice,
        String createdAt) { }
