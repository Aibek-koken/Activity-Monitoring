package com.easylang.activitymonitoring.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.easylang.activitymonitoring.dto.ManagerEditorDtos.CapacityStatus;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.AssignAdditionalEditorRequest;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import com.easylang.activitymonitoring.model.ChiefEditorAvailability;
import com.easylang.activitymonitoring.model.Activity;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.Review;
import com.easylang.activitymonitoring.model.ReviewResult;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.ReassignEditorRequest;
import com.easylang.activitymonitoring.dto.ReviewDtos.ReviewDecisionRequest;
import com.easylang.activitymonitoring.repository.ActivityRepository;
import com.easylang.activitymonitoring.repository.ReviewRepository;
import com.easylang.activitymonitoring.repository.ReviewTransferRepository;
import com.easylang.activitymonitoring.service.ChiefEditorReviewService;
import com.easylang.activitymonitoring.model.Project;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.repository.ChiefEditorAvailabilityRepository;
import com.easylang.activitymonitoring.repository.ProjectRepository;
import com.easylang.activitymonitoring.repository.ProjectChiefEditorRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import com.easylang.activitymonitoring.service.ChiefEditorAssignmentService;
import com.easylang.activitymonitoring.service.ManagerEditorService;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import com.easylang.activitymonitoring.model.AnnotationKind;
import com.easylang.activitymonitoring.model.ReviewAnnotation;
import com.easylang.activitymonitoring.repository.ReviewAnnotationRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ManagerEditorIntegrationTest {
    @Autowired private ManagerEditorService service;
    @Autowired private ProjectRepository projects;
    @Autowired private UserRepository users;
    @Autowired private ChiefEditorAssignmentService assignments;
    @Autowired private ChiefEditorAvailabilityRepository availability;
    @Autowired private ProjectChiefEditorRepository editorAssignments;
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private ActivityRepository activities;
    @Autowired private ReviewRepository reviews;
    @Autowired private ReviewTransferRepository transfers;
    @Autowired private ReviewAnnotationRepository annotations;
    @Autowired private ChiefEditorReviewService reviewService;

    @Test
    void returnsAssignedEditorsAndOtherProjectCandidatesWithKnownCapacity() {
        User manager = findUser("manager@easylang.local");
        Project target = project("US29 target", manager);
        Project other = project("US29 other", manager);
        User responsible = editor("us29-responsible@easylang.local");
        User assistant = editor("us29-assistant@easylang.local");
        User available = editor("us29-available@easylang.local");
        User unknown = editor("us29-unknown@easylang.local");
        User unassigned = editor("us29-unassigned@easylang.local");
        assignments.assign(target, responsible, true);
        assignments.assign(target, assistant, false);
        assignments.assign(other, available, true);
        assignments.assign(other, unknown, false);
        availability.save(new ChiefEditorAvailability(available.getId(), new BigDecimal("12.00"), Instant.now()));

        var response = service.projectEditors(manager.getId(), target.getId());
        assertEquals(2, response.assignedEditors().size());
        assertEquals(responsible.getId(), response.assignedEditors().get(0).editor().editorId());
        assertTrue(response.assignedEditors().get(0).responsible());
        assertFalse(response.assignedEditors().get(1).responsible());
        var candidate = response.candidates().stream()
                .filter(value -> value.editorId().equals(available.getId())).findFirst().orElseThrow();
        assertEquals(CapacityStatus.AVAILABLE, candidate.capacityStatus());
        assertEquals(0, new BigDecimal("12.00").compareTo(candidate.workload().remainingHours()));
        assertEquals(CapacityStatus.UNKNOWN, response.candidates().stream()
                .filter(value -> value.editorId().equals(unknown.getId())).findFirst().orElseThrow().capacityStatus());
        assertTrue(response.candidates().stream().noneMatch(value ->
                value.editorId().equals(responsible.getId()) || value.editorId().equals(assistant.getId())
                        || value.editorId().equals(unassigned.getId())));
    }

    @Test
    void hidesForeignProjectAndRejectsNonManager() {
        User manager = findUser("manager@easylang.local");
        User foreignManager = users.save(new User("us29-manager@easylang.local", "UM",
                "Other Manager", "unused-test-hash", Role.PROJECT_MANAGER));
        Project foreign = project("US29 foreign", foreignManager);
        var error = assertThrows(ResponseStatusException.class,
                () -> service.projectEditors(manager.getId(), foreign.getId()));
        assertEquals(404, error.getStatusCode().value());
        var forbidden = assertThrows(ResponseStatusException.class,
                () -> service.workload(findUser("translator@easylang.local").getId()));
        assertEquals(403, forbidden.getStatusCode().value());
    }

    @Test
    void rejectsUnauthenticatedHttpRequest() throws Exception {
        mvc.perform(get("/api/v1/project-manager/chief-editors/workload"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser(roles = "TRANSLATOR")
    void rejectsWrongRoleAtHttpBoundary() throws Exception {
        mvc.perform(get("/api/v1/project-manager/chief-editors/workload"))
                .andExpect(status().isForbidden());
    }

    @Test
    void assignsAdditionalEditorWithoutChangingEitherResponsibleAssignment() {
        User manager = findUser("manager@easylang.local");
        Project target = project("US29 assign target", manager);
        Project other = project("US29 assign source", manager);
        User responsible = editor("us29-assign-responsible@easylang.local");
        User candidate = editor("us29-assign-candidate@easylang.local");
        assignments.assign(target, responsible, true);
        assignments.assign(other, candidate, true);
        availability.save(new ChiefEditorAvailability(candidate.getId(), new BigDecimal("12.00"), Instant.now()));

        var result = service.assignAdditionalEditor(manager.getId(), target.getId(),
                new AssignAdditionalEditorRequest(candidate.getId()));
        assertFalse(result.responsible());
        assertEquals(candidate.getId(), result.editor().editorId());
        assertFalse(editorAssignments.findByProjectIdAndChiefEditorId(target.getId(), candidate.getId())
                .orElseThrow().isResponsible());
        assertEquals(responsible.getId(), editorAssignments.findByProjectIdAndResponsibleTrue(target.getId())
                .orElseThrow().getChiefEditor().getId());
        assertEquals(candidate.getId(), editorAssignments.findByProjectIdAndResponsibleTrue(other.getId())
                .orElseThrow().getChiefEditor().getId());

        var duplicate = assertThrows(ResponseStatusException.class, () ->
                service.assignAdditionalEditor(manager.getId(), target.getId(),
                        new AssignAdditionalEditorRequest(candidate.getId())));
        assertEquals(409, duplicate.getStatusCode().value());
    }

    @Test
    void rejectsEditorWithoutConfirmedCapacity() {
        User manager = findUser("manager@easylang.local");
        Project target = project("US29 unknown target", manager);
        Project other = project("US29 unknown source", manager);
        User responsible = editor("us29-unknown-responsible@easylang.local");
        User candidate = editor("us29-unknown-candidate@easylang.local");
        assignments.assign(target, responsible, true);
        assignments.assign(other, candidate, true);

        var conflict = assertThrows(ResponseStatusException.class, () ->
                service.assignAdditionalEditor(manager.getId(), target.getId(),
                        new AssignAdditionalEditorRequest(candidate.getId())));
        assertEquals(409, conflict.getStatusCode().value());
        assertFalse(editorAssignments.existsByProjectIdAndChiefEditorId(target.getId(), candidate.getId()));
    }

    @ParameterizedTest
    @CsvSource({"2,FULL", "3,OVERLOADED", ",UNKNOWN"})
    void rechecksCapacityWhenWorkArrivesAfterCandidateSelection(BigDecimal estimate, CapacityStatus status) {
        User manager = findUser("manager@easylang.local");
        Project target = project("US29 capacity target", manager);
        Project source = project("US29 capacity source", manager);
        User candidate = editor("us29-capacity-candidate@easylang.local");
        assignments.assign(target, editor("us29-capacity-owner@easylang.local"), true);
        assignments.assign(source, candidate, true);
        availability.save(new ChiefEditorAvailability(candidate.getId(), new BigDecimal("2"), Instant.now()));
        assertEquals(CapacityStatus.AVAILABLE, candidateStatus(manager, target, candidate));

        Activity activity = activities.save(new Activity("US29-CAP", "New review", source,
                ActivityStatus.UNDER_CHECKING, LocalDate.now()));
        Review review = new Review(activity, candidate, 1, Instant.now());
        if (estimate != null) review.schedule(estimate);
        reviews.saveAndFlush(review);
        assertEquals(status, candidateStatus(manager, target, candidate));
        var conflict = assertThrows(ResponseStatusException.class, () -> service.assignAdditionalEditor(
                manager.getId(), target.getId(), new AssignAdditionalEditorRequest(candidate.getId())));
        assertEquals(409, conflict.getStatusCode().value());
        assertFalse(editorAssignments.existsByProjectIdAndChiefEditorId(target.getId(), candidate.getId()));
    }

    private CapacityStatus candidateStatus(User manager, Project project, User editor) {
        return service.projectEditors(manager.getId(), project.getId()).candidates().stream()
                .filter(candidate -> editor.getId().equals(candidate.editorId()))
                .findFirst().orElseThrow().capacityStatus();
    }

    @Test
    void rejectsInactiveAndMissingEditors() {
        var f = transferFixture("inactive");
        f.assistant().setActive(false);
        for (Long editorId : java.util.List.of(f.assistant().getId(), Long.MAX_VALUE)) {
            var error = assertThrows(ResponseStatusException.class, () -> service.assignAdditionalEditor(
                    f.manager().getId(), f.project().getId(), new AssignAdditionalEditorRequest(editorId)));
            assertEquals(400, error.getStatusCode().value());
        }
        var conflict = assertThrows(ResponseStatusException.class, () -> service.reassignEditor(
                f.manager().getId(), f.project().getId(), f.review().getId(),
                new ReassignEditorRequest(f.assistant().getId(), f.owner().getId())));
        assertEquals(409, conflict.getStatusCode().value());
        assertTrue(transfers.findByReviewIdOrderByIdAsc(f.review().getId()).isEmpty());
    }

    @Test
    void rejectsTranslatorAsEditor() {
        User manager = findUser("manager@easylang.local");
        Project target = project("US29 invalid role", manager);
        User translator = findUser("translator@easylang.local");
        var error = assertThrows(ResponseStatusException.class, () ->
                service.assignAdditionalEditor(manager.getId(), target.getId(),
                        new AssignAdditionalEditorRequest(translator.getId())));
        assertEquals(400, error.getStatusCode().value());
    }

    @Test
    void rejectsAssignmentToForeignProject() {
        User manager = findUser("manager@easylang.local");
        User foreignManager = users.save(new User("us29-foreign-writer@easylang.local", "FM",
                "Foreign Manager", "unused-test-hash", Role.PROJECT_MANAGER));
        Project foreign = project("US29 foreign write", foreignManager);
        User candidate = editor("us29-foreign-candidate@easylang.local");
        var error = assertThrows(ResponseStatusException.class, () ->
                service.assignAdditionalEditor(manager.getId(), foreign.getId(),
                        new AssignAdditionalEditorRequest(candidate.getId())));
        assertEquals(404, error.getStatusCode().value());
    }

    @Test
    void assignmentEndpointRequiresCsrfAndValidatesRequest() throws Exception {
        User manager = findUser("manager@easylang.local");
        Project target = project("US29 csrf target", manager);
        String path = "/api/v1/project-manager/projects/" + target.getId() + "/additional-editors";
        mvc.perform(post(path).with(user(new AuthenticatedUser(manager)))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"editorId\":1}"))
                .andExpect(status().isForbidden());
        mvc.perform(csrfPost(path).with(user(new AuthenticatedUser(manager)))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createsAdditionalAssignmentThroughHttp() throws Exception {
        User manager = findUser("manager@easylang.local");
        Project target = project("US29 HTTP target", manager);
        Project other = project("US29 HTTP source", manager);
        User responsible = editor("us29-http-responsible@easylang.local");
        User candidate = editor("us29-http-candidate@easylang.local");
        assignments.assign(target, responsible, true);
        assignments.assign(other, candidate, true);
        availability.save(new ChiefEditorAvailability(candidate.getId(), new BigDecimal("8.00"), Instant.now()));
        mvc.perform(csrfPost("/api/v1/project-manager/projects/{projectId}/additional-editors", target.getId())
                        .with(user(new AuthenticatedUser(manager)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"editorId\":" + candidate.getId() + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.responsible").value(false))
                .andExpect(jsonPath("$.editor.editorId").value(candidate.getId()));
        assertTrue(editorAssignments.existsByProjectIdAndChiefEditorId(target.getId(), candidate.getId()));
    }

    @Test
    void transfersOpenReviewAndPreservesAuditAndEditorRights() throws Exception {
        var fixture = transferFixture("success");
        fixture.review().attachDocument("us29-key", "brief.pdf", "application/pdf", 120L, "a".repeat(64));
        var annotation = annotations.save(new ReviewAnnotation(fixture.review(), 1, AnnotationKind.HIGHLIGHT,
                "[]", "Introduction", "Check this heading", null, Instant.now()));
        fixture.review().schedule(new BigDecimal("2.00"));
        reviews.flush();
        Long id = fixture.review().getId();
        Long projectId = fixture.project().getId();
        String path = "/api/v1/project-manager/projects/" + projectId + "/reviews/" + id + "/reassign-editor";
        String body = "{\"editorId\":" + fixture.assistant().getId()
                + ",\"expectedCurrentEditorId\":" + fixture.owner().getId() + "}";
        mvc.perform(get("/api/v1/project-manager/projects/{id}/reviews/open", projectId)
                        .with(user(new AuthenticatedUser(fixture.manager()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviews[0].reviewId").value(id));
        mvc.perform(post(path).with(user(new AuthenticatedUser(fixture.manager())))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mvc.perform(csrfPost(path).with(user(new AuthenticatedUser(fixture.manager())))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.editorId").value(fixture.assistant().getId()));
        Review moved = reviews.findById(id).orElseThrow();
        assertEquals(1, moved.getCycleNumber());
        assertEquals("us29-key", moved.getDocumentStorageKey());
        assertEquals("Check this heading", annotations.findByIdAndReviewId(annotation.getId(), id)
                .orElseThrow().getComment());
        var audit = transfers.findByReviewIdOrderByIdAsc(id);
        assertEquals(1, audit.size());
        assertEquals(fixture.manager().getId(), audit.get(0).getManagerId());
        assertEquals(fixture.owner().getId(), audit.get(0).getPreviousEditorId());
        assertEquals(fixture.assistant().getId(), audit.get(0).getNewEditorId());
        assertNotNull(audit.get(0).getTransferredAt());
        assertEquals(0, new BigDecimal("2.00").compareTo(reviews.findById(id).orElseThrow()
                .getExpectedCheckingHours()));
        assertEquals(fixture.owner().getId(), editorAssignments
                .findByProjectIdAndResponsibleTrue(projectId).orElseThrow().getChiefEditor().getId());
        mvc.perform(get("/api/v1/chief-editor/reviews/{id}", id)
                        .with(user(new AuthenticatedUser(fixture.owner()))))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/chief-editor/reviews/{id}", id)
                        .with(user(new AuthenticatedUser(fixture.assistant()))))
                .andExpect(status().isOk());
        reviewService.decide(fixture.assistant().getId(), id,
                new ReviewDecisionRequest(ReviewResult.APPROVED, null, null));
        assertEquals(ReviewResult.APPROVED, reviews.findById(id).orElseThrow().getResult());
        assertEquals(ActivityStatus.COMPLETED, fixture.review().getActivity().getStatus());
    }

    @Test
    void rejectsClosedReviewTransfer() {
        var f = transferFixture("closed");
        f.review().close(ReviewResult.APPROVED, null, null, Instant.now(), LocalDate.now());
        reviews.flush();
        var error = assertThrows(ResponseStatusException.class, () -> service.reassignEditor(
                f.manager().getId(), f.project().getId(), f.review().getId(),
                new ReassignEditorRequest(f.assistant().getId(), f.owner().getId())));
        assertEquals(409, error.getStatusCode().value());
        assertTrue(transfers.findByReviewIdOrderByIdAsc(f.review().getId()).isEmpty());
    }

    @Test
    void rejectsTransferByAnotherManager() throws Exception {
        var f = transferFixture("foreignmanager");
        User otherManager = users.save(new User("us29-transfer-manager@easylang.local", "FM",
                "Other Manager", "unused-test-hash", Role.PROJECT_MANAGER));
        mvc.perform(csrfPost("/api/v1/project-manager/projects/{id}/reviews/{reviewId}/reassign-editor",
                        f.project().getId(), f.review().getId()).with(user(new AuthenticatedUser(otherManager)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReassignEditorRequest(
                                f.assistant().getId(), f.owner().getId()))))
                .andExpect(status().isNotFound());
        assertEquals(f.owner().getId(), f.review().getChiefEditor().getId());
        assertTrue(transfers.findByReviewIdOrderByIdAsc(f.review().getId()).isEmpty());
    }

    @Test
    void rejectsReviewFromAnotherProject() {
        var f = transferFixture("other");
        Project other = project("US29 transfer other project", f.manager());
        var error = assertThrows(ResponseStatusException.class, () -> service.reassignEditor(
                f.manager().getId(), other.getId(), f.review().getId(),
                new ReassignEditorRequest(f.assistant().getId(), f.owner().getId())));
        assertEquals(404, error.getStatusCode().value());
    }

    @Test
    void rejectsEditorNotAssignedAsAssistant() {
        var f = transferFixture("unassigned");
        User outsider = editor("us29-transfer-outsider@easylang.local");
        var error = assertThrows(ResponseStatusException.class, () -> service.reassignEditor(
                f.manager().getId(), f.project().getId(), f.review().getId(),
                new ReassignEditorRequest(outsider.getId(), f.owner().getId())));
        assertEquals(409, error.getStatusCode().value());
    }

    @Test
    void rejectsStaleTransferRequestAndKeepsAuditUnchanged() {
        var f = transferFixture("stale");
        User second = editor("us29-transfer-second@easylang.local");
        assignments.assign(f.project(), second, false);
        service.reassignEditor(f.manager().getId(), f.project().getId(), f.review().getId(),
                new ReassignEditorRequest(f.assistant().getId(), f.owner().getId()));
        var error = assertThrows(ResponseStatusException.class, () -> service.reassignEditor(
                f.manager().getId(), f.project().getId(), f.review().getId(),
                new ReassignEditorRequest(second.getId(), f.owner().getId())));
        assertEquals(409, error.getStatusCode().value());
        assertEquals(1, transfers.findByReviewIdOrderByIdAsc(f.review().getId()).size());
        assertEquals(f.assistant().getId(), f.review().getChiefEditor().getId());
    }

    private TransferFixture transferFixture(String suffix) {
        User manager = findUser("manager@easylang.local");
        Project project = project("US29 transfer " + suffix, manager);
        User owner = editor("us29-transfer-owner-" + suffix + "@easylang.local");
        User assistant = editor("us29-transfer-assistant-" + suffix + "@easylang.local");
        assignments.assign(project, owner, true);
        assignments.assign(project, assistant, false);
        Activity activity = activities.save(new Activity("US29-" + suffix, "Transfer activity",
                project, ActivityStatus.UNDER_CHECKING, LocalDate.now()));
        Review review = reviews.saveAndFlush(new Review(activity, owner, 1, Instant.now()));
        return new TransferFixture(manager, project, owner, assistant, review);
    }

    private record TransferFixture(User manager, Project project, User owner, User assistant, Review review) {}

    // Exercise the application's real cookie-based CSRF flow rather than replacing
    // the shared Spring Security filter's token repository with the test helper.
    private MockHttpServletRequestBuilder csrfPost(String path, Object... uriVariables) throws Exception {
        var result = mvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isOk())
                .andReturn();
        var json = objectMapper.readTree(result.getResponse().getContentAsString());
        Cookie cookie = result.getResponse().getCookie("EASYLANG_XSRF_TOKEN");
        assertNotNull(cookie, "The application must issue a CSRF cookie");
        return post(path, uriVariables)
                .cookie(cookie)
                .header(json.get("headerName").asText(), json.get("token").asText());
    }

    @Test
    void listsOnlyOwnedProjectsIncludingProjectsWithoutActivities() throws Exception {
        User manager = findUser("manager@easylang.local");
        Project owned = project("US29 project without activities", manager);
        User otherManager = users.save(new User("us29-picker-manager@easylang.local", "PM",
                "Other Manager", "unused-test-hash", Role.PROJECT_MANAGER));
        Project foreign = project("US29 foreign picker project", otherManager);
        var result = service.ownedProjects(manager.getId()).projects();
        assertTrue(result.stream().anyMatch(value -> value.projectId().equals(owned.getId())));
        assertTrue(result.stream().noneMatch(value -> value.projectId().equals(foreign.getId())));
        mvc.perform(get("/api/v1/project-manager/chief-editors/projects")
                        .with(user(new AuthenticatedUser(manager))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.projects").isArray());
        mvc.perform(get("/api/v1/project-manager/chief-editors/projects")
                        .with(user(new AuthenticatedUser(findUser("translator@easylang.local")))))
                .andExpect(status().isForbidden());
    }

    private User findUser(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow();
    }

    private User editor(String email) {
        return users.save(new User(email, "TE", email, "unused-test-hash", Role.CHIEF_EDITOR));
    }

    private Project project(String name, User manager) {
        return projects.save(new Project(name, manager, LocalDate.now()));
    }
}
