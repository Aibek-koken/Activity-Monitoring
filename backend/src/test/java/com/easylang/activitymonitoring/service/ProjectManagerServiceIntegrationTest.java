package com.easylang.activitymonitoring.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.easylang.activitymonitoring.dto.ProjectManagerDtos.CreateUserRequest;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ReplaceTranslatorRequest;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.UpdateUserRequest;
import com.easylang.activitymonitoring.model.ActivityTranslator;
import com.easylang.activitymonitoring.model.Role;
import java.time.LocalDate;
import com.easylang.activitymonitoring.repository.ActivityRepository;
import com.easylang.activitymonitoring.repository.ActivityTranslatorRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ProjectManagerServiceIntegrationTest {

    @Autowired private ProjectManagerService service;
    @Autowired private ActivityRepository activities;
    @Autowired private ActivityTranslatorRepository assignments;
    @Autowired private UserRepository users;
    @Autowired private PasswordEncoder passwordEncoder;

    @Test
    void createsTranslatorAndChiefEditorAccountsWithHashedPasswords() {
        var manager = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow();

        var translator = service.createUser(manager.getId(), new CreateUserRequest(
                "Aigerim Sadykova", "aigerim.sadykova@example.test", "DemoPass123!", Role.TRANSLATOR));
        var editor = service.createUser(manager.getId(), new CreateUserRequest(
                "Daniel Kim", "daniel.kim@example.test", "DemoPass123!", Role.CHIEF_EDITOR));

        var storedTranslator = users.findByEmailIgnoreCase("aigerim.sadykova@example.test").orElseThrow();
        assertEquals("AS", storedTranslator.getInitials());
        assertEquals(Role.TRANSLATOR, storedTranslator.getRole());
        assertEquals(translator.id(), storedTranslator.getId());
        assertTrue(passwordEncoder.matches("DemoPass123!", storedTranslator.getPasswordHash()));
        assertFalse(storedTranslator.getPasswordHash().contains("DemoPass123!"));
        assertEquals(Role.CHIEF_EDITOR, users.findByEmailIgnoreCase("daniel.kim@example.test").orElseThrow().getRole());
        assertEquals(editor.role(), Role.CHIEF_EDITOR);
    }

    @Test
    void listsUpdatesAndDeactivatesManagedAccounts() {
        var manager = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow();
        var created = service.createUser(manager.getId(), new CreateUserRequest(
                "Managed Person", "managed.person@example.test", "DemoPass123!", Role.TRANSLATOR));
        var listed = service.users(manager.getId()).users();
        var row = listed.stream().filter(value -> value.id().equals(created.id())).findFirst().orElseThrow();
        assertEquals(Role.TRANSLATOR, row.role());
        assertTrue(row.active());

        var updated = service.updateUser(manager.getId(), created.id(), new UpdateUserRequest(
                "Managed Person Updated", "managed.updated@example.test", "ChangedPass123!", false));
        assertEquals("Managed Person Updated", updated.fullName());
        assertEquals("managed.updated@example.test", updated.email());
        assertFalse(updated.active());
        var stored = users.findByEmailIgnoreCase("managed.updated@example.test").orElseThrow();
        assertTrue(passwordEncoder.matches("ChangedPass123!", stored.getPasswordHash()));
        assertFalse(stored.isActive());

        service.updateUser(manager.getId(), created.id(), new UpdateUserRequest(
                "Managed Person Updated", "managed.updated@example.test", null, true));
        assertTrue(users.findById(created.id()).orElseThrow().isActive());
        service.deactivateUser(manager.getId(), created.id());
        assertFalse(users.findById(created.id()).orElseThrow().isActive());
    }

    @Test
    void rejectsDuplicateEmailsAndManagerAccounts() {
        var manager = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow();

        var duplicate = assertThrows(ResponseStatusException.class, () -> service.createUser(manager.getId(),
                new CreateUserRequest("Maya Duplicate", "translator@easylang.local", "DemoPass123!", Role.TRANSLATOR)));
        assertEquals(HttpStatus.CONFLICT, duplicate.getStatusCode());

        var wrongRole = assertThrows(ResponseStatusException.class, () -> service.createUser(manager.getId(),
                new CreateUserRequest("Another Manager", "another.manager@example.test", "DemoPass123!", Role.PROJECT_MANAGER)));
        assertEquals(HttpStatus.BAD_REQUEST, wrongRole.getStatusCode());
    }

    @Test
    void replacesTheResponsibleTranslatorWithoutCreatingTwoResponsibleAssignments() {
        var manager = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow();
        var replacement = users.findByEmailIgnoreCase("translator3@easylang.local").orElseThrow();
        var previous = users.findByEmailIgnoreCase("translator@easylang.local").orElseThrow();
        var activity = activities.findByActivityNumber("EL-2026-001").orElseThrow();

        service.replaceTranslator(manager.getId(), activity.getId(), new ReplaceTranslatorRequest(replacement.getId()));
        assignments.flush();

        var current = assignments.findByActivityIdAndResponsibleTrue(activity.getId()).orElseThrow();
        assertEquals(replacement.getId(), current.getTranslator().getId());
        assertFalse(assignments.existsByActivityIdAndTranslatorId(activity.getId(), previous.getId()));
        assertTrue(assignments.existsByActivityIdAndTranslatorId(activity.getId(), replacement.getId()));
    }

    @Test
    void allowsAnExistingSupportingTranslatorToTakeOverEvenWithOtherOpenWork() {
        var manager = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow();
        var replacement = users.findByEmailIgnoreCase("translator3@easylang.local").orElseThrow();
        var activity = activities.findByActivityNumber("EL-2026-001").orElseThrow();
        var current = assignments.findByActivityIdAndResponsibleTrue(activity.getId()).orElseThrow();
        var previous = current.getTranslator();
        var otherActivity = assignments.findForProjectManager(manager.getId()).stream()
                .map(ActivityTranslator::getActivity)
                .filter(value -> !value.getId().equals(activity.getId()))
                .findFirst()
                .orElseThrow();

        assignments.saveAndFlush(new ActivityTranslator(activity, replacement, false, LocalDate.now()));
        assignments.saveAndFlush(new ActivityTranslator(otherActivity, replacement, false, LocalDate.now()));

        service.replaceTranslator(manager.getId(), activity.getId(), new ReplaceTranslatorRequest(replacement.getId()));
        assignments.flush();

        var responsible = assignments.findByActivityIdAndResponsibleTrue(activity.getId()).orElseThrow();
        assertEquals(replacement.getId(), responsible.getTranslator().getId());
        assertFalse(assignments.existsByActivityIdAndTranslatorId(activity.getId(), previous.getId()));
        assertTrue(assignments.existsByActivityIdAndTranslatorId(activity.getId(), replacement.getId()));
    }

    @Test
    void rejectsReplacementWhoAlreadyHasActiveWork() {
        var manager = users.findByEmailIgnoreCase("manager@easylang.local").orElseThrow();
        var busyTranslator = users.findByEmailIgnoreCase("translator2@easylang.local").orElseThrow();
        var activity = activities.findByActivityNumber("EL-2026-001").orElseThrow();

        var error = assertThrows(ResponseStatusException.class, () ->
                service.replaceTranslator(manager.getId(), activity.getId(),
                        new ReplaceTranslatorRequest(busyTranslator.getId())));

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
    }
}
