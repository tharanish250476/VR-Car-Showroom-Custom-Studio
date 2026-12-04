package com.showroom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.showroom.dto.ComparisonDto;
import com.showroom.dto.QuoteDto;
import com.showroom.exception.InvalidConfigurationException;
import com.showroom.model.CarConfiguration;
import com.showroom.model.ChangeRequest;
import com.showroom.model.DriveMode;
import com.showroom.model.Priceable;
import com.showroom.repository.ShowroomRepository;
import com.showroom.service.ComparisonService;
import com.showroom.service.CustomisationService;
import com.showroom.service.PdfExportService;
import com.showroom.service.PresetService;
import com.showroom.service.PricingService;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class ShowroomTests {

    @TempDir
    static Path tempDir;

    @DynamicPropertySource
    static void dbPath(DynamicPropertyRegistry registry) {
        registry.add("showroom.db.path", () -> tempDir.resolve("test-showroom.db").toString());
    }

    @Autowired private MockMvc mvc;
    @Autowired private PricingService pricing;
    @Autowired private CustomisationService customisation;
    @Autowired private PresetService presets;
    @Autowired private ComparisonService comparison;
    @Autowired private PdfExportService pdfExport;
    @Autowired private ShowroomRepository repository;

    @Test
    void pricingAndFormattingMatchConfiguredOptions() {
        assertThat(Priceable.formatInr(6_490_000L)).isEqualTo("\u20B964,90,000");

        QuoteDto baseQuote = pricing.quote(presets.get(PresetService.BASE));
        assertThat(baseQuote.totalPrice()).isEqualTo(3_00_00_000L);
        assertThat(baseQuote.driveModeLabel()).isEqualTo("Eco");

        QuoteDto trackQuote = pricing.quote(presets.get(PresetService.TRACK));
        // 3,00,00,000 + 1,20,000 (Neon Cobalt) + 3,40,000 (Track Carbon) + 95,000 + 1,45,000 + 45,000
        assertThat(trackQuote.totalPrice()).isEqualTo(3_07_45_000L);
        assertThat(trackQuote.acceleration0to100()).isLessThan(baseQuote.acceleration0to100());
        assertThat(trackQuote.downforceRating()).isGreaterThan(baseQuote.downforceRating());
    }

    @Test
    void undoStackAndFifoQueueHandleConcurrentRequests() throws Exception {
        String sid = "unit-queue-test";
        customisation.submit(new ChangeRequest(sid, "paint", "electric-crimson"));
        customisation.submit(new ChangeRequest(sid, "wheel", "track-carbon"));
        // No-op change should not push to undo stack
        int depthBeforeNoop = customisation.undoDepth(sid);
        customisation.submit(new ChangeRequest(sid, "wheel", "track-carbon"));
        assertThat(customisation.undoDepth(sid)).isEqualTo(depthBeforeNoop);

        CarConfiguration undone = customisation.undo(sid);
        assertThat(undone.getWheelId()).isEqualTo("aero-blade");
        assertThat(undone.getPaintId()).isEqualTo("electric-crimson");

        assertThatThrownBy(() -> customisation.submit(new ChangeRequest(sid, "paint", "non-existent")))
                .isInstanceOf(InvalidConfigurationException.class);

        ExecutorService pool = Executors.newFixedThreadPool(4);
        List<Callable<CarConfiguration>> tasks = new ArrayList<>();
        for (int i = 0; i < 40; i++) {
            final int idx = i;
            tasks.add(() -> customisation.submit(new ChangeRequest(
                    "concurrent-sid", "underglow", idx % 2 == 0 ? "true" : "false")));
        }
        List<Future<CarConfiguration>> results = pool.invokeAll(tasks);
        for (Future<CarConfiguration> f : results) {
            assertThat(f.get()).isNotNull();
        }
        pool.shutdown();
    }

    @Test
    void comparisonAndPdfGenerationWork() {
        CarConfiguration street = presets.get(PresetService.STREET);
        ComparisonDto cmp = comparison.compareWithBase(street);
        assertThat(cmp.difference()).isPositive();
        assertThat(cmp.rows()).isNotEmpty();

        byte[] pdf = pdfExport.specificationSheet(street);
        String header = new String(pdf, 0, Math.min(pdf.length, 8), StandardCharsets.ISO_8859_1);
        assertThat(header).startsWith("%PDF-1.4");
        assertThat(pdf.length).isGreaterThan(400);
    }

    @Test
    void restEndpointsAndSqlitePersistenceWorkEndToEnd() throws Exception {
        mvc.perform(get("/api/vehicle"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("mercedes-amg-gt"))
                .andExpect(jsonPath("$.driveSide").value("Right-Hand Drive (Indian Spec)"));

        mvc.perform(get("/api/vehicles"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(9));

        mvc.perform(post("/api/session/e2e-test/change")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"option\":\"vehicle\",\"value\":\"tata-safari\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.config.vehicleId").value("tata-safari"));

        mvc.perform(get("/api/options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paints.length()").value(6))
                .andExpect(jsonPath("$.wheels.length()").value(3))
                .andExpect(jsonPath("$.driveModes.length()").value(3));

        mvc.perform(get("/api/presets"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        mvc.perform(post("/api/session/e2e-test/preset/track-edition"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.config.paintId").value("neon-cobalt"))
                .andExpect(jsonPath("$.config.driveMode").value("TRACK"));

        mvc.perform(post("/api/session/e2e-test/change")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"option\":\"paint\",\"value\":\"solar-gold\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.config.paintId").value("solar-gold"));

        mvc.perform(post("/api/session/e2e-test/undo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.config.paintId").value("neon-cobalt"));

        mvc.perform(get("/api/session/e2e-test/compare"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.difference").isNumber());

        mvc.perform(post("/api/session/e2e-test/save")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"E2E Track Build\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("E2E Track Build"));

        mvc.perform(get("/api/session/e2e-test/export.pdf"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF));

        mvc.perform(get("/api/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tableRowCounts.paint_options").value(6))
                .andExpect(jsonPath("$.tableRowCounts.saved_configurations").isNumber());

        long savedId = repository.findAllSaved().get(0).id();
        mvc.perform(delete("/api/configs/" + savedId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deleted").value(savedId));

        assertThat(DriveMode.TRACK.describe()).isNotBlank();
    }
}
