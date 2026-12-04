package com.showroom.dto;

import com.showroom.model.CarConfiguration;

public record PresetInfo(String id, String name, String description, CarConfiguration config) { }
