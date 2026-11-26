package com.easylang.activitymonitoring.service;

import static org.junit.jupiter.api.Assertions.*;

import com.easylang.activitymonitoring.dto.ManagerProjectDtos.*;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.repository.UserRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ManagerProjectServiceIntegrationTest {
    @Autowired private ManagerProjectService service;
    @Autowired private UserRepository users;

    @Test
    void createsProjectAndDraftThenAssignsOneResponsibleTranslator() {
        Long managerId = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow().getId();
        Long translatorId = users.findByEmailIgnoreCase("translator3@easylang.local").orElseThrow().getId();
        ProjectItem project = service.createProject(managerId, new CreateProjectRequest("  Sprint Five Project  "));
        assertEquals("Sprint Five Project", project.name());
        assertEquals("NO_ACTIVITIES", project.status());

        ActivityItem activity = service.createActivity(managerId, project.id(),
                new CreateActivityRequest("SPRINT-5-001", "First text", LocalDate.of(2026, 11, 27), LocalDate.of(2026, 12, 4)));
        assertEquals(ActivityStatus.DRAFT, activity.status());
        assertNull(activity.responsibleTranslatorId());
        assertEquals("ACTIVE", service.project(managerId, project.id()).status());
        assertEquals(1, service.list(managerId).projects().stream()
                .filter(item -> item.id().equals(project.id())).findFirst().orElseThrow().activities().size());

        ActivityItem assigned = service.assignResponsible(managerId, project.id(), activity.id(),
                new AssignResponsibleRequest(translatorId));
        assertEquals(ActivityStatus.ASSIGNED, assigned.status());
        assertEquals(translatorId, assigned.responsibleTranslatorId());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.assignResponsible(managerId, project.id(), activity.id(),
                        new AssignResponsibleRequest(translatorId))).getStatusCode());
    }

    @Test
    void protectsOwnershipAndRejectsInvalidDatesAndDuplicateNumbers() {
        Long managerId = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow().getId();
        ProjectItem project = service.createProject(managerId, new CreateProjectRequest("Ownership Test Project"));
        Long otherManagerId = users.save(new User("manager2@easylang.local", "OM", "Other Manager", "unused", Role.PROJECT_MANAGER)).getId();
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.project(otherManagerId, project.id())).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.createActivity(otherManagerId, project.id(),
                        new CreateActivityRequest("OWN-1", "Text", LocalDate.now(), LocalDate.now()))).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.createActivity(managerId, project.id(),
                        new CreateActivityRequest("OWN-1", "Text", LocalDate.of(2026, 12, 2), LocalDate.of(2026, 12, 1)))).getStatusCode());
        service.createActivity(managerId, project.id(), new CreateActivityRequest("OWN-1", "Text", LocalDate.now(), LocalDate.now()));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.createActivity(managerId, project.id(),
                        new CreateActivityRequest("OWN-1", "Another text", LocalDate.now(), LocalDate.now()))).getStatusCode());
    }

    @Test
    void limitsActiveResponsibleAssignmentsToFive() {
        Long managerId = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow().getId();
        Long translatorId = users.save(new User("newtranslator@easylang.local", "NT", "New Translator", "unused", Role.TRANSLATOR)).getId();
        ProjectItem project = service.createProject(managerId, new CreateProjectRequest("Quota Test Project"));
        for (int index = 1; index <= 5; index++) {
            ActivityItem activity = service.createActivity(managerId, project.id(),
                    new CreateActivityRequest("QUOTA-" + index, "Text " + index, LocalDate.now(), LocalDate.now()));
            service.assignResponsible(managerId, project.id(), activity.id(), new AssignResponsibleRequest(translatorId));
        }
        ActivityItem sixth = service.createActivity(managerId, project.id(),
                new CreateActivityRequest("QUOTA-6", "Text 6", LocalDate.now(), LocalDate.now()));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.assignResponsible(managerId, project.id(), sixth.id(),
                        new AssignResponsibleRequest(translatorId))).getStatusCode());
    }
}
