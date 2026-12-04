package com.showroom.dto;

import java.util.Map;

/** Result of pricing one configuration. All performance figures are illustrative. */
public record QuoteDto(
        long totalPrice,
        String formattedPrice,
        double acceleration0to100,
        int rangeKm,
        int downforceRating,
        String driveModeLabel,
        Map<String, Long> breakdown,
        String disclaimer) { }
