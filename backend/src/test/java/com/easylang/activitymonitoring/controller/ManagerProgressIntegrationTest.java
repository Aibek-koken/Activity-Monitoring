package com.easylang.activitymonitoring.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.easylang.activitymonitoring.model.Activity;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.ActivityTranslator;
import com.easylang.activitymonitoring.model.Project;
import com.easylang.activitymonitoring.model.Review;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.model.WeeklyEstimate;
import com.easylang.activitymonitoring.model.WorkRecord;
import com.easylang.activitymonitoring.repository.ActivityRepository;
import com.easylang.activitymonitoring.repository.ActivityTranslatorRepository;
import com.easylang.activitymonitoring.repository.ProjectRepository;
import com.easylang.activitymonitoring.repository.ReviewRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import com.easylang.activitymonitoring.repository.WeeklyEstimateRepository;
import com.easylang.activitymonitoring.repository.WorkRecordRepository;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.service.ManagerProgressService;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ManagerProgressIntegrationTest {
    private static final LocalDate DAY = LocalDate.of(2026, 11, 30);
    private static final Instant NOW = Instant.parse("2026-11-30T09:00:00Z");
    private static final String API = "/api/v1/project-manager/activities";

    @Autowired private ManagerProgressService service;
    @Autowired private UserRepository users;
    @Autowired private ProjectRepository projects;
    @Autowired private ActivityRepository activities;
    @Autowired private ActivityTranslatorRepository assignments;
    @Autowired private WorkRecordRepository records;
    @Autowired private WeeklyEstimateRepository estimates;
    @Autowired private ReviewRepository reviews;
    @Autowired private MockMvc mvc;

    @Test
    void includesHistoricalTranslatorsAndKeepsReworkSeparate() throws Exception {
        User manager = findUser("manager@easylang.local");
        User previous = findUser("translator@easylang.local");
        User current = findUser("translator2@easylang.local");
        Activity activity = activity("history", manager);
        var oldAssignment = assignments.saveAndFlush(new ActivityTranslator(activity, previous, true, DAY));
        records.save(new WorkRecord(activity, previous, DAY.minusDays(2), decimal("10.50"), decimal("3.25")));
        // Match the existing replacement flow: prior assignment is deleted, but work records remain.
        assignments.delete(oldAssignment);
        assignments.flush();
        assignments.saveAndFlush(new ActivityTranslator(activity, current, true, DAY));
        records.save(new WorkRecord(activity, current, DAY.minusDays(1), decimal("4.25"), null));
        Review review = reviews.saveAndFlush(new Review(activity, findUser("editor@easylang.local"), 1, NOW));
        records.saveAndFlush(new WorkRecord(activity, current, DAY, decimal("0"), decimal("1.75"), decimal("2.50"), review));
        Activity unrelated = activity("unrelated", manager);
        records.saveAndFlush(new WorkRecord(unrelated, current, DAY, decimal("99"), decimal("9")));

        var result = service.activityProgress(manager.getId(), activity.getId());
        assertDecimal("5.00", result.workedHours());
        assertDecimal("14.75", result.translatedVolume());
        assertDecimal("2.50", result.reworkVolume());
        assertEquals(3, result.workRecordCount());
        assertEquals(2, result.knownHoursRecordCount());
        assertEquals(1, result.missingHoursRecordCount());
        assertEquals(2, result.reportingTranslatorCount());
        assertEquals(DAY, result.lastRecordDate());
        assertNull(result.latestEstimate());
        mvc.perform(get(API + "/{id}/progress", activity.getId()).with(user(new AuthenticatedUser(manager))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activity.activityNumber").value("US30-history"))
                .andExpect(jsonPath("$.workedHours").value(5.0))
                .andExpect(jsonPath("$.translatedVolume").value(14.75))
                .andExpect(jsonPath("$.reworkVolume").value(2.5))
                .andExpect(jsonPath("$.missingHoursRecordCount").value(1));
    }

    @Test
    void missingHoursStayUnknownWhenEveryRecordHasNullHours() {
        User manager = findUser("manager@easylang.local");
        Activity activity = activity("unknown-hours", manager);
        records.saveAndFlush(new WorkRecord(activity, findUser("translator@easylang.local"), DAY, decimal("4"), null));
        var result = service.activityProgress(manager.getId(), activity.getId());
        assertNull(result.workedHours());
        assertDecimal("4", result.translatedVolume());
        assertDecimal("0", result.reworkVolume());
        assertEquals(0, result.knownHoursRecordCount());
        assertEquals(1, result.missingHoursRecordCount());
    }

    @Test
    void noRecordsOrEstimateAreNotInventedAsZero() {
        User manager = findUser("manager@easylang.local");
        Activity activity = activity("empty", manager);
        var result = service.activityProgress(manager.getId(), activity.getId());
        assertNull(result.workedHours());
        assertNull(result.translatedVolume());
        assertNull(result.reworkVolume());
        assertNull(result.latestEstimate());
        assertNull(result.lastRecordDate());
        assertEquals(0, result.workRecordCount());
        assertEquals(0, result.reportingTranslatorCount());
    }

    @Test
    void explicitZeroHoursAndRemainingArePreserved() {
        User manager = findUser("manager@easylang.local");
        User translator = findUser("translator@easylang.local");
        Activity activity = activity("zero", manager);
        records.saveAndFlush(new WorkRecord(activity, translator, DAY, decimal("1"), decimal("0")));
        estimates.saveAndFlush(new WeeklyEstimate(activity, translator, DAY, decimal("0"), NOW));
        var result = service.activityProgress(manager.getId(), activity.getId());
        assertDecimal("0", result.workedHours());
        assertEquals(1, result.knownHoursRecordCount());
        assertDecimal("0", result.latestEstimate().remainingVolume());
        assertEquals(DAY, result.latestEstimate().weekStartDate());
    }

    @Test
    void latestEstimateIsFromLatestWeekNotAnOlderWeekUpdatedLater() {
        User manager = findUser("manager@easylang.local");
        Activity activity = activity("latest", manager);
        User translator = findUser("translator@easylang.local");
        User previous = findUser("translator2@easylang.local");
        estimates.save(new WeeklyEstimate(activity, previous, DAY.minusWeeks(1), decimal("90"), NOW.plusSeconds(60)));
        WeeklyEstimate newest = new WeeklyEstimate(activity, translator, DAY, decimal("30"), NOW.minusSeconds(60));
        newest.updateRemainingTextVolume(decimal("24.50"), NOW);
        newest.setCompletedVolumeSnapshot(decimal("20"));
        estimates.saveAndFlush(newest);
        records.saveAndFlush(new WorkRecord(activity, translator, DAY.plusDays(1), decimal("6.25"), decimal("1.50")));
        var report = service.activityProgress(manager.getId(), activity.getId());
        assertDecimal("6.25", report.translatedVolume());
        var latest = report.latestEstimate();
        assertDecimal("24.50", latest.remainingVolume());
        assertDecimal("44.50", latest.estimatedTotalVolume());
        assertTrue(latest.historicalEstimateAvailable());
        assertEquals(DAY, latest.weekStartDate());
        assertEquals(NOW, latest.updatedAt());
    }

    @Test
    void legacyEstimateWithoutSnapshotHasNoEstimatedTotal() {
        User manager = findUser("manager@easylang.local");
        Activity activity = activity("legacy-estimate", manager);
        WeeklyEstimate legacy = new WeeklyEstimate(activity, findUser("translator@easylang.local"), DAY, decimal("12"), NOW);
        estimates.saveAndFlush(legacy);
        var latest = service.activityProgress(manager.getId(), activity.getId()).latestEstimate();
        assertDecimal("12", latest.remainingVolume());
        assertNull(latest.estimatedTotalVolume());
        assertFalse(latest.historicalEstimateAvailable());
    }

    @Test
    void listsOwnedActivitiesEvenWithoutCurrentAssignmentsAndHidesForeignOnes() throws Exception {
        User manager = findUser("manager@easylang.local");
        Activity owned = activity("owned", manager);
        Activity foreign = activity("foreign", otherManager("list"));
        var rows = service.activities(manager.getId()).activities();
        assertTrue(rows.stream().anyMatch(row -> row.activityId().equals(owned.getId())));
        assertTrue(rows.stream().noneMatch(row -> row.activityId().equals(foreign.getId())));
        mvc.perform(get(API).with(user(new AuthenticatedUser(manager))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activities").isArray());
    }

    @Test
    void rejectsForeignAndMissingActivityWithoutLeakingExistence() throws Exception {
        User manager = findUser("manager@easylang.local");
        Activity foreign = activity("private", otherManager("detail"));
        mvc.perform(get(API + "/{id}/progress", foreign.getId()).with(user(new AuthenticatedUser(manager))))
                .andExpect(status().isNotFound());
        mvc.perform(get(API + "/{id}/progress", Long.MAX_VALUE).with(user(new AuthenticatedUser(manager))))
                .andExpect(status().isNotFound());
    }

    @Test
    void rejectsUnauthenticatedAndWrongRoleAtHttpAndServiceBoundaries() throws Exception {
        User manager = findUser("manager@easylang.local");
        User translator = findUser("translator@easylang.local");
        Activity activity = activity("security", manager);
        mvc.perform(get(API)).andExpect(status().isUnauthorized());
        mvc.perform(get(API + "/{id}/progress", activity.getId())).andExpect(status().isUnauthorized());
        mvc.perform(get(API).with(user(new AuthenticatedUser(translator))))
                .andExpect(status().isForbidden());
        mvc.perform(get(API + "/{id}/progress", activity.getId()).with(user(new AuthenticatedUser(translator))))
                .andExpect(status().isForbidden());
        assertEquals(403, assertThrows(ResponseStatusException.class,
                () -> service.activityProgress(translator.getId(), activity.getId())).getStatusCode().value());
    }

    @Test
    void rejectsChiefEditorAtBothProgressEndpoints() throws Exception {
        User chiefEditor = findUser("editor@easylang.local");
        Activity owned = activity("role", findUser("manager@easylang.local"));
        mvc.perform(get(API).with(user(new AuthenticatedUser(chiefEditor))))
                .andExpect(status().isForbidden());
        mvc.perform(get(API + "/{id}/progress", owned.getId()).with(user(new AuthenticatedUser(chiefEditor))))
                .andExpect(status().isForbidden());
    }

    @Test
    void rejectsActivityUnderAnotherOwnedProject() throws Exception {
        User manager = findUser("manager@easylang.local");
        Activity requested = activity("route", manager);
        Activity other = activity("route-other", manager);
        mvc.perform(get("/api/v1/project-manager/projects/{projectId}/activities/{activityId}",
                        other.getProject().getId(), requested.getId()).with(user(new AuthenticatedUser(manager))))
                .andExpect(status().isNotFound());
    }

    private User findUser(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow();
    }

    private User otherManager(String suffix) {
        return users.save(new User("us30-manager-" + suffix + "@easylang.local", "PM",
                "Other Manager", "unused-test-hash", Role.PROJECT_MANAGER));
    }

    private Activity activity(String suffix, User manager) {
        Project project = projects.save(new Project("US30 project " + suffix, manager, DAY));
        return activities.save(new Activity("US30-" + suffix, "Progress fixture " + suffix, project,
                ActivityStatus.IN_PROGRESS, DAY));
    }

    private static BigDecimal decimal(String value) {
        return new BigDecimal(value);
    }

    private static void assertDecimal(String expected, BigDecimal actual) {
        assertNotNull(actual);
        assertEquals(0, decimal(expected).compareTo(actual));
    }
}
