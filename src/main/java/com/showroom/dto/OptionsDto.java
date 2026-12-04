package com.showroom.dto;

import com.showroom.model.PaintOption;
import com.showroom.model.Wheel;
import java.util.List;
import java.util.Map;

/** Everything the front end needs to build its customisation controls. */
public record OptionsDto(
        List<VehicleDto> vehicles,
        List<PaintOption> paints,
        List<Wheel> wheels,
        List<DriveModeInfo> driveModes,
        List<String> lightingColours,
        Map<String, Long> featurePrices) { }
