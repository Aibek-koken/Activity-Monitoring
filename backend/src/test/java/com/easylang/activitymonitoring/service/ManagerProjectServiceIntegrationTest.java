package com.easylang.activitymonitoring.service;

import static org.junit.jupiter.api.Assertions.*;

import com.easylang.activitymonitoring.dto.ManagerProjectDtos.*;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.WorkRecord;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.model.VolumeUnit;
import com.easylang.activitymonitoring.repository.ActivityRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import com.easylang.activitymonitoring.repository.WorkRecordRepository;
import com.easylang.activitymonitoring.repository.NotificationRepository;
import com.easylang.activitymonitoring.model.NotificationType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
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
    @Autowired private ActivityRepository activities;
    @Autowired private WorkRecordRepository workRecords;
    @Autowired private NotificationRepository notifications;

    @Test
    void draftWithTranslatorAndMissingDateActivatesOnlyWhenDatesAreComplete() {
        Long managerId = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow().getId();
        User translator = users.save(new User("draft-date-translator@easylang.local", "DT", "Draft Date Translator", "unused", Role.TRANSLATOR));
        ProjectItem project = service.createProject(managerId, new CreateProjectRequest("Dates Later Project"));
        ActivityItem draft = service.createActivity(managerId, project.id(), new CreateActivityRequest(
                "DATE-LATER-1", "Draft text", LocalDate.of(2026, 12, 1), null, translator.getId(), List.of()));
        assertEquals(ActivityStatus.DRAFT, draft.status());
        assertEquals(translator.getId(), draft.responsibleTranslatorId());
        assertTrue(notifications.findUnreadByUser(translator.getId()).stream()
                .noneMatch(item -> item.getType() == NotificationType.ACTIVITY_ASSIGNED));

        ActivityItem active = service.updateActivity(managerId, project.id(), draft.id(), new UpdateActivityRequest(
                "DATE-LATER-1", "Draft text", LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 5)));
        assertEquals(ActivityStatus.ASSIGNED, active.status());
        assertEquals(1, notifications.findUnreadByUser(translator.getId()).stream()
                .filter(item -> item.getType() == NotificationType.ACTIVITY_ASSIGNED).count());
    }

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
    void alwaysStoresPagesAsTheVolumeUnit() {
        Long managerId = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow().getId();
        ProjectItem project = service.createProject(managerId, new CreateProjectRequest("Volume Unit Project"));
        ActivityItem activity = service.createActivity(managerId, project.id(),
                new CreateActivityRequest("UNITS-1", "Page-counted text", LocalDate.of(2026, 12, 1),
                        LocalDate.of(2026, 12, 20), null, List.of()));
        assertEquals(VolumeUnit.PAGES, activity.volumeUnit());
        assertEquals("pages", activity.volumeUnitLabel());

        ActivityItem updated = service.updateActivity(managerId, project.id(), activity.id(),
                new UpdateActivityRequest("UNITS-1", "Page-counted text", LocalDate.of(2026, 12, 1),
                        LocalDate.of(2026, 12, 20)));
        assertEquals(VolumeUnit.PAGES, updated.volumeUnit());
        assertEquals("pages", updated.volumeUnitLabel());
        assertEquals(VolumeUnit.PAGES, activities.findById(activity.id()).orElseThrow().getVolumeUnit());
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
        ActivityItem datedLater = service.createActivity(managerId, project.id(),
                new CreateActivityRequest("QUOTA-7", "Later text", null, null, translatorId, List.of()));
        assertEquals(ActivityStatus.DRAFT, datedLater.status());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.updateActivity(managerId, project.id(), datedLater.id(),
                        new UpdateActivityRequest("QUOTA-7", "Later text", LocalDate.now(), LocalDate.now())))
                .getStatusCode());
    }

    @Test
    void createsTeamInOneFlowAndEditsProjectAndActivityIncludingPastDates() {
        Long managerId = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow().getId();
        User responsible = users.save(new User("teamlead@easylang.local", "TL", "Team Lead", "unused", Role.TRANSLATOR));
        User assistant = users.save(new User("teamhelper@easylang.local", "TH", "Team Helper", "unused", Role.TRANSLATOR));
        User later = users.save(new User("laterhelper@easylang.local", "LH", "Later Helper", "unused", Role.TRANSLATOR));
        ProjectItem project = service.createProject(managerId, new CreateProjectRequest("Team Project"));
        LocalDate past = LocalDate.now().minusDays(8);

        ActivityItem created = service.createActivity(managerId, project.id(),
                new CreateActivityRequest("TEAM-1", "Original title", past, past.plusDays(4),
                        responsible.getId(), List.of(assistant.getId())));
        assertEquals(ActivityStatus.ASSIGNED, created.status());
        assertEquals(responsible.getId(), created.responsibleTranslatorId());
        assertEquals(List.of(assistant.getId()), created.assistantTranslators().stream().map(AssistantTranslator::id).toList());
        assertEquals(1, service.translators().stream().filter(option -> option.id().equals(assistant.getId()))
                .findFirst().orElseThrow().activeAssistantCount());

        assertEquals("Renamed Team Project", service.updateProject(managerId, project.id(),
                new UpdateProjectRequest("Renamed Team Project")).name());
        ActivityItem updated = service.updateActivity(managerId, project.id(), created.id(),
                new UpdateActivityRequest("TEAM-2", "Updated title", past.minusDays(1), past.plusDays(5)));
        assertEquals("TEAM-2", updated.number());
        assertEquals(past.minusDays(1), updated.startDate());

        assertEquals(2, service.addAssistant(managerId, project.id(), created.id(),
                new AssignAssistantRequest(later.getId())).assistantTranslators().size());
        assertEquals(1, service.removeAssistant(managerId, project.id(), created.id(), later.getId())
                .assistantTranslators().size());

        workRecords.saveAndFlush(new WorkRecord(activities.findById(created.id()).orElseThrow(), assistant,
                past, BigDecimal.ONE, BigDecimal.ONE));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.removeAssistant(managerId, project.id(), created.id(), assistant.getId())).getStatusCode());
    }

    @Test
    void assignsAndEditsResponsibleAndSupportingChiefEditors() {
        Long managerId = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow().getId();
        User sofia = users.save(new User("editor-team-a@easylang.local", "SA", "Sofia Assigned", "unused", Role.CHIEF_EDITOR));
        User elias = users.save(new User("editor-team-b@easylang.local", "EA", "Elias Assigned", "unused", Role.CHIEF_EDITOR));
        User translator = users.save(new User("editor-team-t@easylang.local", "ET", "Editor Team Translator", "unused", Role.TRANSLATOR));

        ProjectItem project = service.createProject(managerId,
                new CreateProjectRequest("Editorial Team Project", sofia.getId()));
        assertEquals(sofia.getId(), project.responsibleChiefEditorId());
        assertEquals("Sofia Assigned", project.responsibleChiefEditorName());
        assertTrue(project.additionalChiefEditors().isEmpty());

        ProjectItem withSupport = service.setProjectEditors(managerId, project.id(),
                new AssignProjectEditorsRequest(sofia.getId(), List.of(elias.getId())));
        assertEquals(sofia.getId(), withSupport.responsibleChiefEditorId());
        assertEquals(List.of("Elias Assigned"), withSupport.additionalChiefEditors().stream()
                .map(ProjectEditor::name).toList());

        ProjectItem changed = service.setProjectEditors(managerId, project.id(),
                new AssignProjectEditorsRequest(elias.getId(), List.of(sofia.getId())));
        assertEquals(elias.getId(), changed.responsibleChiefEditorId());
        assertEquals(List.of("Sofia Assigned"), changed.additionalChiefEditors().stream()
                .map(ProjectEditor::name).toList());

        ProjectItem secondProject = service.createProject(managerId,
                new CreateProjectRequest("Second Editorial Team Project", elias.getId()));
        assertEquals(elias.getId(), secondProject.responsibleChiefEditorId());
        ChiefEditorOption eliasOption = service.chiefEditors().stream()
                .filter(option -> option.id().equals(elias.getId())).findFirst().orElseThrow();
        assertEquals(2, eliasOption.responsibleProjectCount());
        assertEquals(2, eliasOption.assignedProjectCount());

        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.createProject(managerId, new CreateProjectRequest("Invalid Editor Project", translator.getId())))
                .getStatusCode());
        assertTrue(service.list(managerId).projects().stream()
                .noneMatch(item -> item.name().equals("Invalid Editor Project")));
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.setProjectEditors(managerId, project.id(),
                        new AssignProjectEditorsRequest(translator.getId(), List.of()))).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.setProjectEditors(managerId, project.id(),
                        new AssignProjectEditorsRequest(sofia.getId(), List.of(sofia.getId())))).getStatusCode());

        Long outsiderId = users.save(new User("editor-team-manager@easylang.local", "OM", "Other Editor Manager", "unused", Role.PROJECT_MANAGER)).getId();
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.setProjectEditors(outsiderId, project.id(),
                        new AssignProjectEditorsRequest(sofia.getId(), List.of()))).getStatusCode());
    }

    @Test
    void rejectsInvalidTeamsAndForeignEdits() {
        Long managerId = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow().getId();
        User translator = users.save(new User("invalidteam@easylang.local", "IT", "Invalid Team", "unused", Role.TRANSLATOR));
        ProjectItem project = service.createProject(managerId, new CreateProjectRequest("Protected Team Project"));
        LocalDate today = LocalDate.now();
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.createActivity(managerId, project.id(), new CreateActivityRequest(
                        "BAD-TEAM", "Text", today, today, translator.getId(), List.of(translator.getId()))))
                .getStatusCode());
        ActivityItem draft = service.createActivity(managerId, project.id(),
                new CreateActivityRequest("GOOD-TEAM", "Text", today, today));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.addAssistant(managerId, project.id(), draft.id(),
                        new AssignAssistantRequest(translator.getId()))).getStatusCode());
        Long outsiderId = users.save(new User("otherteammanager@easylang.local", "OM", "Other Manager", "unused", Role.PROJECT_MANAGER)).getId();
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.updateProject(outsiderId, project.id(), new UpdateProjectRequest("Wrong"))).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.updateActivity(outsiderId, project.id(), draft.id(),
                        new UpdateActivityRequest("NEW", "Wrong", today, today))).getStatusCode());
    }
}
