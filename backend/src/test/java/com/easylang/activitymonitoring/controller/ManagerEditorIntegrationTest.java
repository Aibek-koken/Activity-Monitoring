package com.easylang.activitymonitoring.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.easylang.activitymonitoring.dto.ManagerEditorDtos.CapacityStatus;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.AssignAdditionalEditorRequest;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.model.ChiefEditorAvailability;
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
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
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

    @Test
    void returnsAssignedEditorsAndOtherProjectCandidatesWithKnownCapacity() {
        User manager = user("manager@easylang.local");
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
        User manager = user("manager@easylang.local");
        User foreignManager = users.save(new User("us29-manager@easylang.local", "UM",
                "Other Manager", "unused-test-hash", Role.PROJECT_MANAGER));
        Project foreign = project("US29 foreign", foreignManager);
        var error = assertThrows(ResponseStatusException.class,
                () -> service.projectEditors(manager.getId(), foreign.getId()));
        assertEquals(404, error.getStatusCode().value());
        var forbidden = assertThrows(ResponseStatusException.class,
                () -> service.workload(user("translator@easylang.local").getId()));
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
        User manager = user("manager@easylang.local");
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
        User manager = user("manager@easylang.local");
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

    @Test
    void rejectsTranslatorAsEditor() {
        User manager = user("manager@easylang.local");
        Project target = project("US29 invalid role", manager);
        User translator = user("translator@easylang.local");
        var error = assertThrows(ResponseStatusException.class, () ->
                service.assignAdditionalEditor(manager.getId(), target.getId(),
                        new AssignAdditionalEditorRequest(translator.getId())));
        assertEquals(400, error.getStatusCode().value());
    }

    @Test
    void rejectsAssignmentToForeignProject() {
        User manager = user("manager@easylang.local");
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
        User manager = user("manager@easylang.local");
        Project target = project("US29 csrf target", manager);
        String path = "/api/v1/project-manager/projects/" + target.getId() + "/additional-editors";
        mvc.perform(post(path).with(user(new AuthenticatedUser(manager)))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"editorId\":1}"))
                .andExpect(status().isForbidden());
        mvc.perform(post(path).with(user(new AuthenticatedUser(manager))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createsAdditionalAssignmentThroughHttp() throws Exception {
        User manager = user("manager@easylang.local");
        Project target = project("US29 HTTP target", manager);
        Project other = project("US29 HTTP source", manager);
        User responsible = editor("us29-http-responsible@easylang.local");
        User candidate = editor("us29-http-candidate@easylang.local");
        assignments.assign(target, responsible, true);
        assignments.assign(other, candidate, true);
        availability.save(new ChiefEditorAvailability(candidate.getId(), new BigDecimal("8.00"), Instant.now()));
        mvc.perform(post("/api/v1/project-manager/projects/{projectId}/additional-editors", target.getId())
                        .with(user(new AuthenticatedUser(manager))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"editorId\":" + candidate.getId() + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.responsible").value(false))
                .andExpect(jsonPath("$.editor.editorId").value(candidate.getId()));
        assertTrue(editorAssignments.existsByProjectIdAndChiefEditorId(target.getId(), candidate.getId()));
    }

    private User user(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow();
    }

    private User editor(String email) {
        return users.save(new User(email, "TE", email, "unused-test-hash", Role.CHIEF_EDITOR));
    }

    private Project project(String name, User manager) {
        return projects.save(new Project(name, manager, LocalDate.now()));
    }
}
