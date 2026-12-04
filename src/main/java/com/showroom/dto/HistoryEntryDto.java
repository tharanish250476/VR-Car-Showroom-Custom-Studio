package com.showroom.dto;

public record HistoryEntryDto(long id, String action, String detail, long priceInr, String createdAt) { }
