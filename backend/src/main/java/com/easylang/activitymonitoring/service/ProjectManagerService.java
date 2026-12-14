package com.easylang.activitymonitoring.service;

import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ActivityAssignmentResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.AssignedTranslatorResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.CreateUserRequest;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.CreateUserResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.DashboardResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ManagedUserResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ManagedUsersResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ReplaceTranslatorRequest;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.TranslatorResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.UpdateUserRequest;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.ActivityTranslator;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.repository.ActivityTranslatorRepository;
import com.easylang.activitymonitoring.repository.ProjectChiefEditorRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProjectManagerService {
    private static final List<ActivityStatus> ACTIVE_RESPONSIBLE = List.of(
            ActivityStatus.ASSIGNED, ActivityStatus.IN_PROGRESS, ActivityStatus.CORRECTION_REQUIRED);
    private final ActivityTranslatorRepository assignments;
    private final ProjectChiefEditorRepository editors;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final NotificationWriter notificationWriter;
    private final java.time.Clock businessClock;
    private final NotificationHistoryService notificationHistoryService;

    public ProjectManagerService(ActivityTranslatorRepository assignments, ProjectChiefEditorRepository editors,
                                 UserRepository users, PasswordEncoder passwordEncoder,
                                 NotificationWriter notificationWriter, java.time.Clock businessClock,
                                 NotificationHistoryService notificationHistoryService) {
        this.assignments = assignments;
        this.editors = editors;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.notificationWriter = notificationWriter;
        this.businessClock = businessClock;
        this.notificationHistoryService = notificationHistoryService;
    }

    @Transactional(readOnly = true)
    public DashboardResponse dashboard(Long managerId) {
        List<ActivityTranslator> managerAssignments = assignments.findForProjectManager(managerId);
        Map<Long, Integer> openCounts = managerAssignments.stream()
                .filter(a -> isOpen(a.getActivity().getStatus()))
                .collect(Collectors.groupingBy(a -> a.getTranslator().getId(), Collectors.mapping(
                        a -> a.getActivity().getId(), Collectors.collectingAndThen(Collectors.toSet(), s -> s.size()))));
        List<TranslatorResponse> translators = users.findByRoleAndActiveTrueOrderByFullNameAsc(Role.TRANSLATOR)
                .stream().map(user -> {
                    int open = openCounts.getOrDefault(user.getId(), 0);
                    int responsible = assignments.findActiveResponsibleActivityIds(user.getId(), ACTIVE_RESPONSIBLE,
                            LocalDate.now()).size();
                    return new TranslatorResponse(user.getId(), user.getFullName(), user.getInitials(), open == 0, open,
                            responsible);
                }).toList();
        Map<Long, List<ActivityTranslator>> byActivity = managerAssignments.stream().collect(
                Collectors.groupingBy(a -> a.getActivity().getId(), LinkedHashMap::new, Collectors.toList()));
        List<ActivityAssignmentResponse> rows = byActivity.values().stream().map(activityAssignments -> {
            var activity = activityAssignments.get(0).getActivity();
            List<AssignedTranslatorResponse> assignedTranslators = activityAssignments.stream()
                    .map(a -> new AssignedTranslatorResponse(a.getTranslator().getId(),
                            a.getTranslator().getFullName(), a.isResponsible(), a.getAssignedDate()))
                    .toList();
            return new ActivityAssignmentResponse(activity.getId(), activity.getProject().getId(),
                    activity.getActivityNumber(), activity.getActivityName(), activity.getProject().getProjectName(),
                    activity.getStatus(), assignedTranslators);
        }).toList();
        return new DashboardResponse(translators, rows);
    }

    @Transactional(readOnly = true)
    public ManagedUsersResponse users(Long managerId) {
        requireManager(managerId);
        return new ManagedUsersResponse(users.findByRoleInOrderByFullNameAsc(
                        List.of(Role.TRANSLATOR, Role.CHIEF_EDITOR)).stream()
                .map(this::toManagedUser)
                .toList());
    }

    @Transactional
    public ManagedUserResponse updateUser(Long managerId, Long userId, UpdateUserRequest request) {
        requireManager(managerId);
        User user = users.findById(userId)
                .filter(value -> value.getRole() == Role.TRANSLATOR || value.getRole() == Role.CHIEF_EDITOR)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        users.findByEmailIgnoreCase(email)
                .filter(existing -> !existing.getId().equals(userId))
                .ifPresent(existing -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
                });
        String fullName = request.fullName().trim();
        user.updateProfile(email, initials(fullName), fullName);
        if (request.password() != null && !request.password().isBlank()) {
            user.updatePasswordHash(passwordEncoder.encode(request.password()));
        }
        if (request.active() != null) {
            user.setActive(request.active());
        }
        users.saveAndFlush(user);
        return toManagedUser(user);
    }

    @Transactional
    public void deactivateUser(Long managerId, Long userId) {
        requireManager(managerId);
        User user = users.findById(userId)
                .filter(value -> value.getRole() == Role.TRANSLATOR || value.getRole() == Role.CHIEF_EDITOR)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        user.setActive(false);
        users.saveAndFlush(user);
    }

    private ManagedUserResponse toManagedUser(User user) {
        int responsible;
        int assignmentCount;
        if (user.getRole() == Role.TRANSLATOR) {
            responsible = assignments.findActiveResponsibleActivityIds(user.getId(), ACTIVE_RESPONSIBLE,
                    LocalDate.now()).size();
            assignmentCount = responsible + assignments.findActiveAssistantActivityIds(user.getId(),
                    ACTIVE_RESPONSIBLE, LocalDate.now()).size();
        } else {
            responsible = (int) editors.countByChiefEditorIdAndResponsibleTrue(user.getId());
            assignmentCount = (int) editors.countByChiefEditorId(user.getId());
        }
        return new ManagedUserResponse(user.getId(), user.getFullName(), user.getEmail(),
                user.getInitials(), user.getRole(), user.isActive(), assignmentCount, responsible);
    }

    private void requireManager(Long managerId) {
        users.findById(managerId)
                .filter(user -> user.isActive() && user.getRole() == Role.PROJECT_MANAGER)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Project Manager access required"));
    }

    @Transactional
    public CreateUserResponse createUser(Long managerId, CreateUserRequest request) {
        requireManager(managerId);
        if (request.role() != Role.TRANSLATOR && request.role() != Role.CHIEF_EDITOR) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only Translator and Chief Editor accounts can be created here");
        }
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (users.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        String fullName = request.fullName().trim();
        User user = new User(email, initials(fullName), fullName,
                passwordEncoder.encode(request.password()), request.role());
        users.saveAndFlush(user);
        return new CreateUserResponse(user.getId(), user.getFullName(), user.getEmail(),
                user.getInitials(), user.getRole());
    }

    private String initials(String fullName) {
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 1) {
            return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase(Locale.ROOT);
        }
        return (parts[0].substring(0, 1) + parts[parts.length - 1].substring(0, 1))
                .toUpperCase(Locale.ROOT);
    }

    @Transactional
    public void replaceTranslator(Long managerId, Long activityId, ReplaceTranslatorRequest request) {
        List<ActivityTranslator> activityAssignments = assignments.findAllByActivityId(activityId);
        ActivityTranslator current = activityAssignments.stream()
                .filter(ActivityTranslator::isResponsible)
                .filter(a -> a.getActivity().getProject().getProjectManager().getId().equals(managerId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Activity not found"));
        User replacement = users.findById(request.translatorId())
                .filter(u -> u.getRole() == Role.TRANSLATOR && u.isActive())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Translator is unavailable"));
        if (current.getTranslator().getId().equals(replacement.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a different translator");
        }
        notificationHistoryService.markActivitySeen(current.getTranslator().getId(), activityId);
        ActivityTranslator existing = assignments.findByActivityIdAndTranslatorId(activityId, replacement.getId())
                .orElse(null);
        // A person who already supports this activity can take it over. Other
        // open assignments still block a replacement so the candidate list and
        // the server rule stay consistent.
        boolean hasConflictingWork = existing == null && assignments.findForProjectManager(managerId).stream()
                .anyMatch(a -> a.getTranslator().getId().equals(replacement.getId())
                        && !a.getActivity().getId().equals(activityId)
                        && isOpen(a.getActivity().getStatus()));
        if (hasConflictingWork) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Translator has active assigned activities in your projects");
        }
        int responsibleCount = assignments.findActiveResponsibleActivityIds(replacement.getId(),
                ACTIVE_RESPONSIBLE, LocalDate.now()).size();
        if (responsibleCount >= 5) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Translator already has 5 active responsible activities");
        }
        if (existing == null) {
            assignments.deleteAll(activityAssignments.stream().filter(ActivityTranslator::isResponsible).toList());
            assignments.flush();
            ActivityTranslator assigned = assignments.saveAndFlush(new ActivityTranslator(current.getActivity(), replacement, true, LocalDate.now(businessClock)));
            notificationWriter.insertInCurrentTransaction(com.easylang.activitymonitoring.model.Notification.assignmentChanged(
                    replacement, current.getActivity(), assigned.getId(), businessClock.instant()));
            return;
        }

        activityAssignments.stream()
                .filter(ActivityTranslator::isResponsible)
                .filter(previous -> !previous.getId().equals(existing.getId()))
                .forEach(assignments::delete);
        assignments.flush();
        existing.setResponsible(true);
        notificationWriter.insertInCurrentTransaction(com.easylang.activitymonitoring.model.Notification.assignmentChanged(
                replacement, current.getActivity(), existing.getId(), businessClock.instant()));
    }

    private boolean isOpen(ActivityStatus status) {
        return status != ActivityStatus.FINISHED && status != ActivityStatus.UNDER_CHECKING
                && status != ActivityStatus.CORRECTED && status != ActivityStatus.COMPLETED;
    }
}
