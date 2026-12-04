package com.showroom.service;

import com.showroom.dto.PresetInfo;
import com.showroom.exception.NotFoundException;
import com.showroom.model.CarConfiguration;
import com.showroom.model.DriveMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/** The three factory builds. A LinkedHashMap keeps them in display order. */
@Service
public class PresetService {

    public static final String BASE = "base-commuter";
    public static final String STREET = "street-performance";
    public static final String TRACK = "track-edition";

    private final Map<String, CarConfiguration> presets = new LinkedHashMap<>();
    private final Map<String, PresetInfo> info = new LinkedHashMap<>();

    public PresetService() {
        CarConfiguration base = new CarConfiguration();
        base.setDriveMode(DriveMode.ECO);
        base.setWheelId("aero-blade");
        base.setPaintId("obsidian-matte");
        add(BASE, "Base Commuter", "Eco mode, standard alloys, basic paint, no aero packages", base);

        CarConfiguration street = new CarConfiguration();
        street.setDriveMode(DriveMode.SPORT);
        street.setWheelId("forged-split-spoke");
        street.setPaintId("electric-crimson");
        street.setActiveRearWing(true);
        add(STREET, "Street Performance", "Sport mode, forged wheels, Electric Crimson, active rear wing", street);

        CarConfiguration track = new CarConfiguration();
        track.setDriveMode(DriveMode.TRACK);
        track.setWheelId("track-carbon");
        track.setPaintId("neon-cobalt");
        track.setCarbonSplitter(true);
        track.setActiveRearWing(true);
        track.setUnderglow(true);
        track.setLighting("cyan");
        add(TRACK, "Track Edition", "Track mode, carbon wheels, Neon Cobalt, full aero, cyan underglow", track);
    }

    private void add(String id, String name, String description, CarConfiguration cfg) {
        presets.put(id, cfg);
        info.put(id, new PresetInfo(id, name, description, cfg.copy()));
    }

    public List<PresetInfo> list() { return new ArrayList<>(info.values()); }

    public CarConfiguration get(String id) {
        CarConfiguration c = presets.get(id);
        if (c == null) {
            throw new NotFoundException("Unknown preset: " + id);
        }
        return c.copy();
    }

    public String nameOf(String id) {
        PresetInfo p = info.get(id);
        if (p == null) {
            throw new NotFoundException("Unknown preset: " + id);
        }
        return p.name();
    }
}
