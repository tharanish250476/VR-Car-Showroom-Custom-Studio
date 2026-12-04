package com.showroom.dto;

import com.showroom.model.CarConfiguration;

public record StudioStateDto(
        String sessionId,
        CarConfiguration config,
        QuoteDto quote,
        int undoDepth,
        long requestsProcessed) { }
