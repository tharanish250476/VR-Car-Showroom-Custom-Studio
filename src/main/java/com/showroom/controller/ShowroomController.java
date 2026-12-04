package com.showroom.controller;

import com.showroom.dto.ChangeBody;
import com.showroom.dto.ComparisonDto;
import com.showroom.dto.HistoryEntryDto;
import com.showroom.dto.OptionsDto;
import com.showroom.dto.PresetInfo;
import com.showroom.dto.QuoteDto;
import com.showroom.dto.SaveBody;
import com.showroom.dto.SavedConfigDto;
import com.showroom.dto.StudioStateDto;
import com.showroom.dto.VehicleDto;
import com.showroom.model.CarConfiguration;
import com.showroom.model.Priceable;
import com.showroom.model.Vehicle;
import com.showroom.repository.ShowroomRepository;
import com.showroom.service.CustomisationService;
import com.showroom.service.PresetService;
import com.showroom.service.PricingService;
import com.showroom.service.StudioService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ShowroomController {

    private final PricingService pricing;
    private final CustomisationService customisation;
    private final PresetService presets;
    private final StudioService studio;
    private final ShowroomRepository repository;

    public ShowroomController(PricingService pricing, CustomisationService customisation,
                              PresetService presets, StudioService studio,
                              ShowroomRepository repository) {
        this.pricing = pricing;
        this.customisation = customisation;
        this.presets = presets;
        this.studio = studio;
        this.repository = repository;
    }

    /* ---------- catalogue ---------- */

    @GetMapping("/vehicle")
    public VehicleDto vehicle() {
        return VehicleDto.from(pricing.getVehicle());
    }

    @GetMapping("/vehicles")
    public List<VehicleDto> vehicles() {
        return customisation.getVehicles().stream().map(VehicleDto::from).toList();
    }

    @GetMapping("/options")
    public OptionsDto options() {
        return customisation.options(pricing.getFeaturePrices());
    }

    @GetMapping("/presets")
    public List<PresetInfo> presets() {
        return presets.list();
    }

    @GetMapping("/config/default")
    public CarConfiguration defaultConfig() {
        return new CarConfiguration();
    }

    @PostMapping("/quote")
    public QuoteDto quote(@RequestBody CarConfiguration configuration) {
        return pricing.quote(configuration);
    }

    /* ---------- one customer's studio session ---------- */

    @GetMapping("/session/{sid}")
    public StudioStateDto state(@PathVariable("sid") String sid) {
        return studio.state(sid);
    }

    @PostMapping("/session/{sid}/change")
    public StudioStateDto change(@PathVariable("sid") String sid, @RequestBody ChangeBody body) {
        return studio.change(sid, body.option(), body.value());
    }

    @PostMapping("/session/{sid}/preset/{preset}")
    public StudioStateDto preset(@PathVariable("sid") String sid, @PathVariable("preset") String preset) {
        return studio.applyPreset(sid, preset);
    }

    @PostMapping("/session/{sid}/undo")
    public StudioStateDto undo(@PathVariable("sid") String sid) {
        return studio.undo(sid);
    }

    @PostMapping("/session/{sid}/reset")
    public StudioStateDto reset(@PathVariable("sid") String sid) {
        return studio.reset(sid);
    }

    @PostMapping("/session/{sid}/save")
    public SavedConfigDto save(@PathVariable("sid") String sid, @RequestBody SaveBody body) {
        return studio.save(sid, body.name());
    }

    @PostMapping("/session/{sid}/load/{id}")
    public StudioStateDto load(@PathVariable("sid") String sid, @PathVariable("id") long id) {
        return studio.load(sid, id);
    }

    @GetMapping("/session/{sid}/compare")
    public ComparisonDto compare(@PathVariable("sid") String sid) {
        return studio.compare(sid);
    }

    @GetMapping("/session/{sid}/history")
    public List<HistoryEntryDto> history(@PathVariable("sid") String sid) {
        return studio.history(sid);
    }

    @GetMapping("/session/{sid}/export.pdf")
    public ResponseEntity<byte[]> exportPdf(@PathVariable("sid") String sid) {
        byte[] bytes = studio.exportPdf(sid);
        return ResponseEntity.ok()
                .header("Content-Disposition", "attachment; filename=\"nyx-gt-specification.pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }

    /* ---------- saved builds and diagnostics ---------- */

    @GetMapping("/configs")
    public List<SavedConfigDto> savedBuilds() {
        return studio.savedBuilds();
    }

    @GetMapping("/configs/{id}")
    public SavedConfigDto savedBuild(@PathVariable("id") long id) {
        return studio.savedBuild(id);
    }

    @DeleteMapping("/configs/{id}")
    public Map<String, Object> deleteSavedBuild(@PathVariable("id") long id) {
        studio.deleteSavedBuild(id);
        return Map.of("deleted", id);
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("requestsProcessed", customisation.getProcessedCount());
        out.put("requestsPending", customisation.getPendingCount());
        Map<String, Long> tables = new LinkedHashMap<>();
        for (String t : List.of("vehicles", "paint_options", "wheel_designs", "drive_modes",
                "vehicle_prices", "saved_configurations", "customisation_history")) {
            tables.put(t, repository.countRows(t));
        }
        out.put("tableRowCounts", tables);
        return out;
    }
}
