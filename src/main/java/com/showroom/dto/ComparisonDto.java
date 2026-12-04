package com.showroom.dto;

import java.util.List;

public record ComparisonDto(
        String baseName,
        long basePrice,
        long buildPrice,
        long difference,
        String formattedDifference,
        List<ComparisonRow> rows) { }
