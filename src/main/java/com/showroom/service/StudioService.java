package com.showroom.service;

import com.showroom.dto.ComparisonDto;
import com.showroom.dto.HistoryEntryDto;
import com.showroom.dto.QuoteDto;
import com.showroom.dto.SavedConfigDto;
import com.showroom.dto.StudioStateDto;
import com.showroom.exception.InvalidConfigurationException;
import com.showroom.exception.NotFoundException;
import com.showroom.model.CarConfiguration;
import com.showroom.model.ChangeRequest;
import com.showroom.repository.ShowroomRepository;
import java.util.List;
import org.springframework.stereotype.Service;

/** Ties sessions, pricing, presets, comparison, PDF export and the database together. */
@Service
public class StudioService {

    private final CustomisationService customisation;
    private final PricingService pricing;
    private final PresetService presets;
    private final ComparisonService comparison;
    private final PdfExportService pdf;
    private final ShowroomRepository repository;

    public StudioService(CustomisationService customisation, PricingService pricing,
                         PresetService presets, ComparisonService comparison,
                         PdfExportService pdf, ShowroomRepository repository) {
        this.customisation = customisation;
        this.pricing = pricing;
        this.presets = presets;
        this.comparison = comparison;
        this.pdf = pdf;
        this.repository = repository;
    }

    public StudioStateDto state(String sid) {
        CarConfiguration cfg = customisation.current(sid);
        return build(sid, cfg);
    }

    public StudioStateDto change(String sid, String option, String value) {
        CarConfiguration before = customisation.current(sid);
        CarConfiguration after = customisation.submit(new ChangeRequest(sid, option, value));
        if (!after.equals(before)) {
            log(sid, "change", describe(option, value), after);
        }
        return build(sid, after);
    }

    public StudioStateDto applyPreset(String sid, String presetId) {
        CarConfiguration current = customisation.current(sid);
        CarConfiguration presetCfg = presets.get(presetId);
        presetCfg.setVehicleId(current.getVehicleId());
        CarConfiguration after = customisation.submit(new ChangeRequest(sid, presetCfg));
        log(sid, "preset", "Preset: " + presets.nameOf(presetId), after);
        return build(sid, after);
    }

    public StudioStateDto reset(String sid) {
        CarConfiguration after = customisation.submit(new ChangeRequest(sid, new CarConfiguration()));
        log(sid, "reset", "Reset to default build", after);
        return build(sid, after);
    }

    public StudioStateDto undo(String sid) {
        CarConfiguration after = customisation.undo(sid);
        log(sid, "undo", "Undid previous customisation", after);
        return build(sid, after);
    }

    public SavedConfigDto save(String sid, String name) {
        if (name == null || name.isBlank()) {
            throw new InvalidConfigurationException("A name is required to save a build");
        }
        String clean = name.trim();
        if (clean.length() > 60) {
            clean = clean.substring(0, 60);
        }
        CarConfiguration cfg = customisation.current(sid);
        QuoteDto q = pricing.quote(cfg);
        SavedConfigDto saved = repository.saveConfiguration(clean, cfg, q.totalPrice());
        log(sid, "save", "Saved build: " + clean, cfg);
        return saved;
    }

    public StudioStateDto load(String sid, long savedId) {
        SavedConfigDto saved = repository.findSaved(savedId)
                .orElseThrow(() -> new NotFoundException("No saved build with id " + savedId));
        CarConfiguration after = customisation.submit(new ChangeRequest(sid, saved.config()));
        log(sid, "load", "Loaded build: " + saved.name(), after);
        return build(sid, after);
    }

    public List<SavedConfigDto> savedBuilds() { return repository.findAllSaved(); }

    public SavedConfigDto savedBuild(long id) {
        return repository.findSaved(id).orElseThrow(() -> new NotFoundException("No saved build with id " + id));
    }

    public void deleteSavedBuild(long id) {
        if (!repository.deleteSaved(id)) {
            throw new NotFoundException("No saved build with id " + id);
        }
    }

    public List<HistoryEntryDto> history(String sid) { return repository.recentHistory(sid, 20); }

    public ComparisonDto compare(String sid) { return comparison.compareWithBase(customisation.current(sid)); }

    public byte[] exportPdf(String sid) { return pdf.specificationSheet(customisation.current(sid)); }

    private StudioStateDto build(String sid, CarConfiguration cfg) {
        return new StudioStateDto(sid, cfg, pricing.quote(cfg), customisation.undoDepth(sid),
                customisation.getProcessedCount());
    }

    private void log(String sid, String action, String detail, CarConfiguration cfg) {
        repository.addHistory(sid, action, detail, pricing.quote(cfg).totalPrice());
    }

    private String describe(String option, String value) {
        return switch (option) {
            case "vehicle" -> "Model: " + customisation.requireVehicle(value).getName();
            case "paint" -> "Paint: " + customisation.requirePaint(value).getName();
            case "wheel" -> "Wheels: " + customisation.requireWheel(value).getName();
            case "driveMode" -> "Drive mode: " + value.toUpperCase();
            case "carbonSplitter" -> "Carbon front splitter: " + onOff(value);
            case "activeRearWing" -> "Active rear wing: " + onOff(value);
            case "underglow" -> "Underglow: " + onOff(value);
            case "cabinAmbient" -> "Cabin ambient lighting: " + onOff(value);
            case "lighting" -> "Lighting colour: " + value;
            default -> option + ": " + value;
        };
    }

    private static String onOff(String v) { return "true".equalsIgnoreCase(v) ? "on" : "off"; }
}
