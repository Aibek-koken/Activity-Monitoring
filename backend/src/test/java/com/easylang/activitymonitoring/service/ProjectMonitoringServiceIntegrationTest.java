package com.easylang.activitymonitoring.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.ProblemActivityResponse;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.Severity;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.TranslatorPerformanceResponseRow;
import com.easylang.activitymonitoring.model.Activity;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.ActivityTranslator;
import com.easylang.activitymonitoring.model.AnnotationKind;
import com.easylang.activitymonitoring.model.Project;
import com.easylang.activitymonitoring.model.Review;
import com.easylang.activitymonitoring.model.ReviewAnnotation;
import com.easylang.activitymonitoring.model.ReviewResult;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.model.VolumeUnit;
import com.easylang.activitymonitoring.model.WeeklyEstimate;
import com.easylang.activitymonitoring.model.WorkRecord;
import com.easylang.activitymonitoring.repository.ActivityRepository;
import com.easylang.activitymonitoring.repository.ActivityTranslatorRepository;
import com.easylang.activitymonitoring.repository.ProjectRepository;
import com.easylang.activitymonitoring.repository.ReviewAnnotationRepository;
import com.easylang.activitymonitoring.repository.ReviewRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import com.easylang.activitymonitoring.repository.WeeklyEstimateRepository;
import com.easylang.activitymonitoring.repository.WorkRecordRepository;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ProjectMonitoringServiceIntegrationTest {

    @Autowired private ProjectMonitoringService service;
    @Autowired private UserRepository users;
    @Autowired private ProjectRepository projects;
    @Autowired private ActivityRepository activities;
    @Autowired private ActivityTranslatorRepository assignments;
    @Autowired private WorkRecordRepository workRecords;
    @Autowired private WeeklyEstimateRepository estimates;
    @Autowired private ReviewRepository reviews;
    @Autowired private ReviewAnnotationRepository annotations;

    private final String tag = UUID.randomUUID().toString().substring(0, 8);
    private final LocalDate today = LocalDate.now();
    private User manager;
    private User editor;
    private Project project;
    private int counter;

    @BeforeEach
    void createIsolatedManagerAndProject() {
        manager = users.save(new User("pm-" + tag + "@test.local", "PM", "Test Manager", "hash", Role.PROJECT_MANAGER));
        editor = users.save(new User("ce-" + tag + "@test.local", "CE", "Test Editor", "hash", Role.CHIEF_EDITOR));
        project = projects.save(new Project("Monitoring " + tag, manager, today.minusDays(90)));
    }

    // ---------------------------------------------------------------- US-34

    @Test
    void flagsRisingEstimatesLowProgressAndMissingWorkButNotHealthyOrFinishedActivities() {
        User t1 = translator("Rising Translator");
        User t2 = translator("Slow Starter");
        User t3 = translator("Idle Translator");
        User t4 = translator("Healthy Translator");
        User t5 = translator("New Translator");
        User t6 = translator("Done Translator");

        Activity rising = activity("RISING", ActivityStatus.IN_PROGRESS, t1, 20);
        record(rising, t1, 1, "20", "4");
        estimate(rising, t1, 2, "10", "90");   // total 100
        estimate(rising, t1, 1, "20", "100");  // total 120, +20%

        Activity lowProgress = activity("LOW", ActivityStatus.IN_PROGRESS, t2, 30);
        lowProgress.useVolumeUnit(VolumeUnit.WORDS);
        activities.save(lowProgress);
        record(lowProgress, t2, 1, "2", "1");
        estimate(lowProgress, t2, 1, "2", "98"); // 2 of 100

        Activity noWork = activity("NOWORK", ActivityStatus.ASSIGNED, t3, 10);

        Activity healthy = activity("HEALTHY", ActivityStatus.IN_PROGRESS, t4, 20);
        record(healthy, t4, 1, "60", "6");
        estimate(healthy, t4, 1, "60", "40");    // 60%

        activity("FRESH", ActivityStatus.ASSIGNED, t5, 2);
        activity("FINISHED", ActivityStatus.FINISHED, t6, 40);

        var result = service.problemActivities(manager.getId());

        assertEquals(5, result.monitoredActivities(), "finished activities are not monitored");
        assertEquals(Set.of(rising.getActivityNumber(), lowProgress.getActivityNumber(), noWork.getActivityNumber()),
                result.activities().stream().map(ProblemActivityResponse::activityNumber).collect(Collectors.toSet()));

        ProblemActivityResponse risingRow = row(result.activities(), rising);
        assertEquals(List.of("RISING_ESTIMATE"), codes(risingRow));
        assertEquals(Severity.MEDIUM, risingRow.severity());
        assertEquals(0, new BigDecimal("120").compareTo(risingRow.estimatedTotalVolume()));
        assertEquals(0, new BigDecimal("100").compareTo(risingRow.previousEstimatedTotalVolume()));

        ProblemActivityResponse lowRow = row(result.activities(), lowProgress);
        assertEquals(List.of("LOW_PROGRESS"), codes(lowRow));
        assertEquals(Severity.HIGH, lowRow.severity());
        assertEquals(VolumeUnit.WORDS, lowRow.volumeUnit());
        assertTrue(lowRow.signals().get(0).message().contains("words"));

        ProblemActivityResponse idleRow = row(result.activities(), noWork);
        assertEquals(List.of("NO_WORK_RECORDED"), codes(idleRow));
        assertNull(idleRow.estimatedTotalVolume());

        assertEquals(Severity.MEDIUM, result.activities().get(result.activities().size() - 1).severity(),
                "most urgent activities are listed first");
    }

    @Test
    void ignoresLegacyEstimatesWithoutCompletedVolumeSnapshot() {
        User translator = translator("Legacy Translator");
        Activity legacy = activity("LEGACY", ActivityStatus.IN_PROGRESS, translator, 20);
        record(legacy, translator, 1, "50", "5");
        WeeklyEstimate older = new WeeklyEstimate(legacy, translator, week(2), new BigDecimal("10"), Instant.now());
        WeeklyEstimate newer = new WeeklyEstimate(legacy, translator, week(1), new BigDecimal("500"), Instant.now());
        estimates.saveAll(List.of(older, newer));

        var result = service.problemActivities(manager.getId());

        assertTrue(result.activities().isEmpty(),
                "estimates without a snapshot must not be turned into a made-up estimated total");
    }

    @Test
    void doesNotShowAnotherManagersActivities() {
        User translator = translator("Private Translator");
        activity("PRIVATE", ActivityStatus.ASSIGNED, translator, 15);
        User otherManager = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow();

        var others = service.problemActivities(otherManager.getId());

        assertTrue(others.activities().stream().noneMatch(a -> a.activityName().contains(tag)));
    }

    // ---------------------------------------------------------------- US-35

    @Test
    void identifiesTranslatorsWithManyMistakesAndSlowPace() {
        User fast1 = translator("Fast One");
        User fast2 = translator("Fast Two");
        User slow = translator("Slow Sam");
        User sloppy = translator("Sloppy Sue");
        User sparse = translator("Sparse Sid");

        timedWork(fast1, "25", "5", "25", "5");  // 5.00 pages/hour
        timedWork(fast2, "20", "5", "20", "5");  // 4.00 pages/hour
        timedWork(slow, "6", "5", "6", "5");     // 1.20 pages/hour -> below 60% of the 4.00 median
        timedWork(sparse, "30", "3", null, null); // only 3 timed hours: not enough to judge pace

        Activity checked = activity("CHECKED", ActivityStatus.CORRECTION_REQUIRED, sloppy, 30);
        record(checked, sloppy, 1, "10", "1");
        Review first = closedCorrection(checked, 1, 4);
        closedCorrection(checked, 2, 3);
        annotations.save(new ReviewAnnotation(first, 1, AnnotationKind.HIGHLIGHT, "[]", null, "typo", null, Instant.now()));

        var result = service.translatorPerformance(manager.getId());

        TranslatorPerformanceResponseRow slowRow = performance(result.translators(), slow);
        assertEquals(List.of("SLOW_PACE"), flagCodes(slowRow));
        assertEquals(Severity.HIGH, slowRow.severity());
        assertEquals(0, new BigDecimal("1.20").compareTo(slowRow.pacePerHour()));
        assertEquals(0, new BigDecimal("4.00").compareTo(slowRow.teamMedianPace()));

        assertTrue(performance(result.translators(), fast1).flags().isEmpty());
        assertTrue(performance(result.translators(), fast2).flags().isEmpty());

        TranslatorPerformanceResponseRow sparseRow = performance(result.translators(), sparse);
        assertNull(sparseRow.pacePerHour(), "pace needs enough timed hours");
        assertTrue(sparseRow.flags().isEmpty());

        TranslatorPerformanceResponseRow sloppyRow = performance(result.translators(), sloppy);
        assertEquals(List.of("MANY_MISTAKES"), flagCodes(sloppyRow));
        assertEquals(Severity.HIGH, sloppyRow.severity());
        assertEquals(2, sloppyRow.decidedReviews());
        assertEquals(2, sloppyRow.correctionRequests());
        assertEquals(7, sloppyRow.pagesToRedo());
        assertEquals(1, sloppyRow.flaggedMarks());
        assertEquals(0, new BigDecimal("70.0").compareTo(sloppyRow.redoPercent()));

        assertNotNull(result.rules());
        assertFalse(result.translators().isEmpty());
        assertTrue(result.translators().get(0).severity() != null, "flagged translators are listed first");
    }

    @Test
    void doesNotComparePaceAcrossDifferentVolumeUnits() {
        User pagesTranslator = translator("Pages Person");
        User wordsTranslator = translator("Words Person");
        // Different units would be wildly different numbers; with one person per unit there is no peer median.
        timedWork(pagesTranslator, "10", "5", "10", "5");
        Activity words = activity("WORDS", ActivityStatus.IN_PROGRESS, wordsTranslator, 20);
        words.useVolumeUnit(VolumeUnit.WORDS);
        activities.save(words);
        record(words, wordsTranslator, 1, "900", "5");
        record(words, wordsTranslator, 2, "900", "5");

        var result = service.translatorPerformance(manager.getId());

        TranslatorPerformanceResponseRow wordsRow = performance(result.translators(), wordsTranslator);
        assertEquals(VolumeUnit.WORDS, wordsRow.volumeUnit());
        assertNull(wordsRow.teamMedianPace());
        assertTrue(wordsRow.flags().isEmpty());
        assertEquals(VolumeUnit.PAGES, performance(result.translators(), pagesTranslator).volumeUnit());
    }

    // ---------------------------------------------------------------- helpers

    private User translator(String name) {
        String key = (name.replace(" ", ".") + "-" + tag).toLowerCase();
        return users.save(new User(key + "@test.local", "TT", name, "hash", Role.TRANSLATOR));
    }

    private Activity activity(String label, ActivityStatus status, User responsible, int assignedDaysAgo) {
        Activity activity = activities.save(new Activity("MON-" + tag + "-" + label + "-" + (counter++),
                label + " " + tag, project, status, today.minusDays(assignedDaysAgo)));
        assignments.save(new ActivityTranslator(activity, responsible, true, today.minusDays(assignedDaysAgo)));
        return activity;
    }

    private void record(Activity activity, User translator, int daysAgo, String volume, String hours) {
        workRecords.save(new WorkRecord(activity, translator, today.minusDays(daysAgo), new BigDecimal(volume),
                hours == null ? null : new BigDecimal(hours)));
    }

    /** Two daily records for one translator on a fresh activity; a null second value means no hours recorded. */
    private void timedWork(User translator, String volume1, String hours1, String volume2, String hours2) {
        Activity activity = activity("PACE-" + translator.getFullName().replace(" ", ""),
                ActivityStatus.IN_PROGRESS, translator, 20);
        record(activity, translator, 1, volume1, hours1);
        if (volume2 != null) record(activity, translator, 2, volume2, hours2);
    }

    private void estimate(Activity activity, User translator, int weeksAgo, String completedSnapshot, String remaining) {
        WeeklyEstimate estimate = new WeeklyEstimate(activity, translator, week(weeksAgo),
                new BigDecimal(remaining), Instant.now());
        estimate.setCompletedVolumeSnapshot(new BigDecimal(completedSnapshot));
        estimates.save(estimate);
    }

    private Review closedCorrection(Activity activity, int cycle, int pagesToRedo) {
        Review review = new Review(activity, editor, cycle, Instant.now());
        review.close(ReviewResult.CORRECTION_REQUESTED, "Please redo", pagesToRedo, Instant.now(), today);
        return reviews.save(review);
    }

    private LocalDate week(int weeksAgo) {
        return today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(weeksAgo);
    }

    private ProblemActivityResponse row(List<ProblemActivityResponse> rows, Activity activity) {
        return rows.stream().filter(r -> r.activityId().equals(activity.getId())).findFirst().orElseThrow();
    }

    private List<String> codes(ProblemActivityResponse row) {
        return row.signals().stream().map(s -> s.code()).toList();
    }

    private TranslatorPerformanceResponseRow performance(List<TranslatorPerformanceResponseRow> rows, User translator) {
        return rows.stream().filter(r -> r.translatorId().equals(translator.getId())).findFirst().orElseThrow();
    }

    private List<String> flagCodes(TranslatorPerformanceResponseRow row) {
        return row.flags().stream().map(s -> s.code()).toList();
    }
}
