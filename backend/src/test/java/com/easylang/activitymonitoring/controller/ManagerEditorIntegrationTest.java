package com.easylang.activitymonitoring.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.easylang.activitymonitoring.dto.ManagerEditorDtos.CapacityStatus;
import com.easylang.activitymonitoring.model.ChiefEditorAvailability;
import com.easylang.activitymonitoring.model.Project;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.repository.ChiefEditorAvailabilityRepository;
import com.easylang.activitymonitoring.repository.ProjectRepository;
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
