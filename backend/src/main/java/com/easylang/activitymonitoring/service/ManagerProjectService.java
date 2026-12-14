package com.easylang.activitymonitoring.service;

import com.easylang.activitymonitoring.dto.ManagerProjectDtos.*;
import com.easylang.activitymonitoring.model.*;
import com.easylang.activitymonitoring.repository.*;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ManagerProjectService {
    private static final List<ActivityStatus> ACTIVE_RESPONSIBLE = List.of(
            ActivityStatus.ASSIGNED, ActivityStatus.IN_PROGRESS, ActivityStatus.CORRECTION_REQUIRED);
    private final ProjectRepository projects;
    private final ActivityRepository activities;
    private final ActivityTranslatorRepository assignments;
    private final WorkRecordRepository workRecords;
    private final UserRepository users;
    private final ProjectChiefEditorRepository projectChiefEditors;
    private final ReviewRepository reviews;
    private final NotificationWriter notificationWriter;
    private final Clock clock;

    public ManagerProjectService(ProjectRepository projects, ActivityRepository activities,
                                 ActivityTranslatorRepository assignments, WorkRecordRepository workRecords,
                                 UserRepository users, ProjectChiefEditorRepository projectChiefEditors,
                                 ReviewRepository reviews, NotificationWriter notificationWriter, Clock clock) {
        this.projects = projects;
        this.activities = activities;
        this.assignments = assignments;
        this.workRecords = workRecords;
        this.users = users;
        this.projectChiefEditors = projectChiefEditors;
        this.reviews = reviews;
        this.notificationWriter = notificationWriter;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public ProjectList list(Long managerId) {
        Map<Long, List<ProjectChiefEditor>> editorsByProject = projectChiefEditors
                .findAllForManagerWithEditor(managerId).stream()
                .collect(Collectors.groupingBy(assignment -> assignment.getProject().getId(),
                        LinkedHashMap::new, Collectors.toList()));
        return new ProjectList(projects.findByProjectManagerIdOrderByProjectNameAsc(managerId)
                .stream().map(project -> toProject(project,
                        editorsByProject.getOrDefault(project.getId(), List.of()))).toList());
    }

    @Transactional(readOnly = true)
    public ProjectItem project(Long managerId, Long projectId) {
        return toProject(ownedProject(managerId, projectId));
    }

    @Transactional
    public ProjectItem createProject(Long managerId, CreateProjectRequest request) {
        String name = required(request.name(), 180, "Project name");
        if (projects.existsByProjectNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A project with this name already exists");
        }
        User manager = users.findById(managerId).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Map<Long, User> editors = request.responsibleChiefEditorId() == null
                ? Map.of() : validatedChiefEditors(request.responsibleChiefEditorId(), List.of());
        Project project;
        try {
            project = projects.saveAndFlush(new Project(name, manager, LocalDate.now(clock)));
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A project with this name already exists");
        }
        if (request.responsibleChiefEditorId() != null) {
            replaceProjectEditors(project, request.responsibleChiefEditorId(), List.of(), editors);
        }
        return toProject(project);
    }

    @Transactional
    public ProjectItem updateProject(Long managerId, Long projectId, UpdateProjectRequest request) {
        Project project = ownedProject(managerId, projectId);
        String name = required(request.name(), 180, "Project name");
        if (!project.getProjectName().equalsIgnoreCase(name) && projects.existsByProjectNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A project with this name already exists");
        }
        project.rename(name);
        try {
            projects.flush();
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A project with this name already exists");
        }
        return toProject(project);
    }

    @Transactional
    public ActivityItem createActivity(Long managerId, Long projectId, CreateActivityRequest request) {
        Project project = ownedProject(managerId, projectId);
        String number = required(request.number(), 40, "Activity number");
        String name = required(request.name(), 220, "Activity name");
        validateDates(request.startDate(), request.dueDate(), false);
        List<Long> assistantIds = validatedAssistantIds(request.responsibleTranslatorId(), request.assistantTranslatorIds());
        if (activities.existsByActivityNumberIgnoreCase(number)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An activity with this number already exists");
        }
        Activity activity = new Activity(number, name, project, ActivityStatus.DRAFT, LocalDate.now(clock));
        activity.setPlannedDates(request.startDate(), request.dueDate());
        activity.useVolumeUnit(VolumeUnit.PAGES);
        try {
            activities.saveAndFlush(activity);
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An activity with this number already exists");
        }
        if (request.responsibleTranslatorId() != null) {
            assignResponsibleInternal(activity, request.responsibleTranslatorId());
            assistantIds.stream().sorted().forEach(id -> assignAssistantInternal(activity, id));
            if (activity.getStatus() == ActivityStatus.ASSIGNED) notifyAssignedTeam(activity);
        }
        return toActivity(activity);
    }

    @Transactional
    public ActivityItem updateActivity(Long managerId, Long projectId, Long activityId,
                                       UpdateActivityRequest request) {
        ownedProject(managerId, projectId);
        Activity activity = lockedActivity(projectId, activityId);
        if (!List.of(ActivityStatus.DRAFT, ActivityStatus.ASSIGNED, ActivityStatus.IN_PROGRESS).contains(activity.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Activity details cannot be edited at this stage");
        }
        String number = required(request.number(), 40, "Activity number");
        String name = required(request.name(), 220, "Activity name");
        validateDates(request.startDate(), request.dueDate(), activity.getStatus() != ActivityStatus.DRAFT);
        if (!activity.getActivityNumber().equalsIgnoreCase(number) && activities.existsByActivityNumberIgnoreCase(number)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An activity with this number already exists");
        }
        activity.updateDetails(number, name, request.startDate(), request.dueDate());
        if (activity.getStatus() == ActivityStatus.DRAFT && activity.hasPlannedDates()
                && assignments.existsByActivityIdAndResponsibleTrue(activityId)) {
            ensureDraftTeamCapacity(activityId);
            activity.assignResponsible();
            notifyAssignedTeam(activity);
        }
        activity.useVolumeUnit(VolumeUnit.PAGES);
        try {
            activities.flush();
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An activity with this number already exists");
        }
        return toActivity(activity);
    }

    @Transactional(readOnly = true)
    public ActivityItem activity(Long managerId, Long projectId, Long activityId) {
        ownedProject(managerId, projectId);
        return toActivity(ownedActivity(projectId, activityId));
    }

    @Transactional(readOnly = true)
    public List<TranslatorOption> translators() {
        return users.findByRoleAndActiveTrueOrderByFullNameAsc(Role.TRANSLATOR).stream()
                .map(user -> new TranslatorOption(user.getId(), user.getFullName(), user.getInitials(),
                        assignments.findActiveResponsibleActivityIds(user.getId(), ACTIVE_RESPONSIBLE,
                                LocalDate.now(clock)).size(),
                        assignments.findActiveAssistantActivityIds(user.getId(), ACTIVE_RESPONSIBLE,
                                LocalDate.now(clock)).size()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ChiefEditorOption> chiefEditors() {
        return users.findByRoleAndActiveTrueOrderByFullNameAsc(Role.CHIEF_EDITOR).stream()
                .map(editor -> new ChiefEditorOption(editor.getId(), editor.getFullName(), editor.getInitials(),
                        (int) projectChiefEditors.countByChiefEditorIdAndResponsibleTrue(editor.getId()),
                        (int) projectChiefEditors.countByChiefEditorId(editor.getId()),
                        reviews.countByChiefEditorIdAndResultIsNull(editor.getId())))
                .toList();
    }

    @Transactional
    public ProjectItem setProjectEditors(Long managerId, Long projectId, AssignProjectEditorsRequest request) {
        Project project = ownedProject(managerId, projectId);
        List<Long> additionalIds = request.additionalChiefEditorIds() == null
                ? List.of() : request.additionalChiefEditorIds();
        Map<Long, User> editors = validatedChiefEditors(request.responsibleChiefEditorId(), additionalIds);
        replaceProjectEditors(project, request.responsibleChiefEditorId(), additionalIds, editors);
        return toProject(project);
    }

    @Transactional
    public ActivityItem assignResponsible(Long managerId, Long projectId, Long activityId,
                                          AssignResponsibleRequest request) {
        return assignInitialTeam(managerId, projectId, activityId,
                new AssignInitialTeamRequest(request.translatorId(), List.of()));
    }

    @Transactional
    public ActivityItem assignInitialTeam(Long managerId, Long projectId, Long activityId,
                                          AssignInitialTeamRequest request) {
        if (request.responsibleTranslatorId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a translator");
        }
        List<Long> assistantIds = validatedAssistantIds(request.responsibleTranslatorId(), request.assistantTranslatorIds());
        ownedProject(managerId, projectId);
        Activity activity = lockedActivity(projectId, activityId);
        assignResponsibleInternal(activity, request.responsibleTranslatorId());
        assistantIds.stream().sorted().forEach(id -> assignAssistantInternal(activity, id));
        if (activity.getStatus() == ActivityStatus.ASSIGNED) notifyAssignedTeam(activity);
        return toActivity(activity);
    }

    @Transactional
    public ActivityItem addAssistant(Long managerId, Long projectId, Long activityId,
                                     AssignAssistantRequest request) {
        if (request.translatorId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an assistant translator");
        }
        ownedProject(managerId, projectId);
        Activity activity = lockedActivity(projectId, activityId);
        requireOpenTeam(activity);
        assignAssistantInternal(activity, request.translatorId());
        ActivityTranslator added = assignments.findByActivityIdAndTranslatorId(activityId, request.translatorId()).orElseThrow();
        notificationWriter.insertInCurrentTransaction(Notification.assignment(
                added.getTranslator(), activity, added.getId(), clock.instant()));
        return toActivity(activity);
    }

    @Transactional
    public ActivityItem removeAssistant(Long managerId, Long projectId, Long activityId, Long translatorId) {
        ownedProject(managerId, projectId);
        Activity activity = lockedActivity(projectId, activityId);
        requireOpenTeam(activity);
        ActivityTranslator assistant = assignments.findByActivityIdAndTranslatorId(activityId, translatorId)
                .filter(assignment -> !assignment.isResponsible())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Assistant not found"));
        if (workRecords.countByActivityIdAndTranslatorId(activityId, translatorId) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This assistant has work records and cannot be removed");
        }
        assignments.delete(assistant);
        assignments.flush();
        return toActivity(activity);
    }

    private void assignResponsibleInternal(Activity activity, Long translatorId) {
        Long activityId = activity.getId();
        if (activity.getStatus() != ActivityStatus.DRAFT || assignments.existsByActivityIdAndResponsibleTrue(activityId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This activity already has a responsible translator");
        }
        User translator = users.findByIdForUpdate(translatorId)
                .filter(user -> user.isActive() && user.getRole() == Role.TRANSLATOR)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an active translator"));
        int activeCount = assignments.findActiveResponsibleActivityIds(translator.getId(), ACTIVE_RESPONSIBLE,
                LocalDate.now(clock)).size();
        if (activity.hasPlannedDates() && activeCount >= 5) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This translator already has 5 active responsible activities");
        }
        if (assignments.existsByActivityIdAndTranslatorId(activityId, translator.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This translator is already assigned to the activity");
        }
        assignments.saveAndFlush(new ActivityTranslator(activity, translator, true, LocalDate.now(clock)));
        if (activity.hasPlannedDates()) activity.assignResponsible();
        activities.flush();
    }

    private void assignAssistantInternal(Activity activity, Long translatorId) {
        if (activity.getStatus() != ActivityStatus.DRAFT) requireOpenTeam(activity);
        User translator = users.findByIdForUpdate(translatorId)
                .filter(user -> user.isActive() && user.getRole() == Role.TRANSLATOR)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an active translator"));
        if (assignments.existsByActivityIdAndTranslatorId(activity.getId(), translatorId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This translator is already on the activity");
        }
        int activeCount = assignments.findActiveAssistantActivityIds(translatorId, ACTIVE_RESPONSIBLE,
                LocalDate.now(clock)).size();
        if (activity.hasPlannedDates() && activeCount >= 10) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This translator already has 10 active assisting activities");
        }
        assignments.saveAndFlush(new ActivityTranslator(activity, translator, false, LocalDate.now(clock)));
    }

    private void notifyAssignedTeam(Activity activity) {
        assignments.findByActivityId(activity.getId()).forEach(assignment -> notificationWriter.insertInCurrentTransaction(
                Notification.assignment(assignment.getTranslator(), activity, assignment.getId(), clock.instant())));
    }

    private void ensureDraftTeamCapacity(Long activityId) {
        for (ActivityTranslator assignment : assignments.findByActivityId(activityId).stream()
                .sorted(Comparator.comparing(value -> value.getTranslator().getId())).toList()) {
            users.findByIdForUpdate(assignment.getTranslator().getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Assigned translator is unavailable"));
            int active = assignment.isResponsible()
                    ? assignments.findActiveResponsibleActivityIds(assignment.getTranslator().getId(),
                            ACTIVE_RESPONSIBLE, LocalDate.now(clock)).size()
                    : assignments.findActiveAssistantActivityIds(assignment.getTranslator().getId(),
                            ACTIVE_RESPONSIBLE, LocalDate.now(clock)).size();
            int limit = assignment.isResponsible() ? 5 : 10;
            if (active >= limit) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "A translator on this draft has reached the active assignment limit");
            }
        }
    }

    private Map<Long, User> validatedChiefEditors(Long responsibleId, List<Long> additionalIds) {
        Set<Long> requestedIds = new HashSet<>(additionalIds);
        if (requestedIds.size() != additionalIds.size() || requestedIds.contains(null)
                || requestedIds.contains(responsibleId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose each chief editor only once");
        }
        if (responsibleId != null) {
            requestedIds.add(responsibleId);
        }
        Map<Long, User> editors = new LinkedHashMap<>();
        for (Long editorId : requestedIds) {
            User editor = users.findById(editorId)
                    .filter(user -> user.isActive() && user.getRole() == Role.CHIEF_EDITOR)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Choose an active chief editor"));
            editors.put(editorId, editor);
        }
        return editors;
    }

    private void replaceProjectEditors(Project project, Long responsibleId, List<Long> additionalIds,
                                       Map<Long, User> editors) {
        List<ProjectChiefEditor> current = projectChiefEditors.findAllByProjectIdWithEditor(project.getId());
        Set<Long> desiredIds = new HashSet<>(additionalIds);
        if (responsibleId != null) {
            desiredIds.add(responsibleId);
        }
        for (ProjectChiefEditor assignment : current) {
            if (!desiredIds.contains(assignment.getChiefEditor().getId())) {
                projectChiefEditors.delete(assignment);
            }
        }
        projectChiefEditors.flush();

        List<ProjectChiefEditor> remaining = projectChiefEditors.findAllByProjectIdWithEditor(project.getId());
        for (ProjectChiefEditor assignment : remaining) {
            if (assignment.isResponsible() && !assignment.getChiefEditor().getId().equals(responsibleId)) {
                if (desiredIds.contains(assignment.getChiefEditor().getId())) {
                    assignment.makeAssistant();
                } else {
                    projectChiefEditors.delete(assignment);
                }
            }
        }
        projectChiefEditors.flush();

        if (responsibleId != null) {
            ProjectChiefEditor responsible = projectChiefEditors
                    .findByProjectIdAndChiefEditorId(project.getId(), responsibleId)
                    .orElseGet(() -> projectChiefEditors.save(
                            new ProjectChiefEditor(project, editors.get(responsibleId), true)));
            if (!responsible.isResponsible()) {
                responsible.makeResponsible();
            }
            projectChiefEditors.saveAndFlush(responsible);
        }

        for (Long additionalId : additionalIds) {
            ProjectChiefEditor additional = projectChiefEditors
                    .findByProjectIdAndChiefEditorId(project.getId(), additionalId)
                    .orElseGet(() -> projectChiefEditors.save(
                            new ProjectChiefEditor(project, editors.get(additionalId), false)));
            if (additional.isResponsible()) {
                additional.makeAssistant();
            }
            projectChiefEditors.save(additional);
        }
        projectChiefEditors.flush();
    }

    private void requireOpenTeam(Activity activity) {
        if (activity.getStatus() != ActivityStatus.ASSIGNED && activity.getStatus() != ActivityStatus.IN_PROGRESS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Assistants can be changed only while work is active");
        }
    }

    private Activity lockedActivity(Long projectId, Long activityId) {
        return activities.findByIdForUpdate(activityId)
                .filter(value -> value.getProject().getId().equals(projectId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Activity not found"));
    }

    private void validateDates(LocalDate startDate, LocalDate dueDate, boolean required) {
        if ((required && (startDate == null || dueDate == null))
                || (startDate != null && dueDate != null && startDate.isAfter(dueDate))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid start and due date");
        }
    }

    private List<Long> validatedAssistantIds(Long responsibleId, List<Long> requestedIds) {
        List<Long> assistantIds = requestedIds == null ? List.of() : requestedIds;
        if (responsibleId == null && !assistantIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a responsible translator before adding assistants");
        }
        Set<Long> distinctIds = new HashSet<>(assistantIds);
        if (distinctIds.size() != assistantIds.size() || distinctIds.contains(null)
                || distinctIds.contains(responsibleId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose each translator only once");
        }
        return assistantIds;
    }

    private Project ownedProject(Long managerId, Long projectId) {
        return projects.findById(projectId)
                .filter(project -> project.getProjectManager().getId().equals(managerId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    private Activity ownedActivity(Long projectId, Long activityId) {
        return activities.findById(activityId)
                .filter(activity -> activity.getProject().getId().equals(projectId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Activity not found"));
    }

    private ProjectItem toProject(Project project) {
        return toProject(project, projectChiefEditors.findAllByProjectIdWithEditor(project.getId()));
    }

    private ProjectItem toProject(Project project, List<ProjectChiefEditor> editors) {
        List<ActivityItem> items = activities.findByProjectIdOrderByCreatedDateDescActivityNumberAsc(project.getId())
                .stream().map(this::toActivity).toList();
        String status = items.isEmpty() ? "NO_ACTIVITIES" : items.stream().allMatch(item -> item.status() == ActivityStatus.COMPLETED)
                ? "COMPLETED" : "ACTIVE";
        ProjectChiefEditor responsible = editors.stream()
                .filter(ProjectChiefEditor::isResponsible).findFirst().orElse(null);
        List<ProjectEditor> additional = editors.stream()
                .filter(editor -> !editor.isResponsible())
                .map(editor -> new ProjectEditor(editor.getChiefEditor().getId(),
                        editor.getChiefEditor().getFullName()))
                .toList();
        return new ProjectItem(project.getId(), project.getProjectName(), project.getCreatedDate(), status, items,
                responsible == null ? null : responsible.getChiefEditor().getId(),
                responsible == null ? null : responsible.getChiefEditor().getFullName(),
                additional);
    }

    private ActivityItem toActivity(Activity activity) {
        List<ActivityTranslator> team = assignments.findAllByActivityId(activity.getId());
        ActivityTranslator responsible = team.stream().filter(ActivityTranslator::isResponsible).findFirst().orElse(null);
        return new ActivityItem(activity.getId(), activity.getActivityNumber(), activity.getActivityName(),
                activity.getStatus(), activity.getCreatedDate(), activity.getStartDate(), activity.getDueDate(),
                activity.getVolumeUnit(), activity.getVolumeUnit().plural(),
                responsible == null ? null : responsible.getTranslator().getId(),
                responsible == null ? null : responsible.getTranslator().getFullName(),
                team.stream().filter(assignment -> !assignment.isResponsible())
                        .map(assignment -> new AssistantTranslator(assignment.getTranslator().getId(),
                                assignment.getTranslator().getFullName())).toList());
    }

    private String required(String value, int maxLength, String label) {
        if (value == null || value.isBlank() || value.trim().length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " must be 1–" + maxLength + " characters");
        }
        return value.trim();
    }
}
