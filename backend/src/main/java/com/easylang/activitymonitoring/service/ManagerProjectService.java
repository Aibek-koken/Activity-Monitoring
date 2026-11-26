package com.easylang.activitymonitoring.service;

import com.easylang.activitymonitoring.dto.ManagerProjectDtos.*;
import com.easylang.activitymonitoring.model.*;
import com.easylang.activitymonitoring.repository.*;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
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
    private final UserRepository users;
    private final Clock clock;

    public ManagerProjectService(ProjectRepository projects, ActivityRepository activities,
                                 ActivityTranslatorRepository assignments, UserRepository users, Clock clock) {
        this.projects = projects;
        this.activities = activities;
        this.assignments = assignments;
        this.users = users;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public ProjectList list(Long managerId) {
        return new ProjectList(projects.findByProjectManagerIdOrderByProjectNameAsc(managerId)
                .stream().map(this::toProject).toList());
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
        try {
            return toProject(projects.saveAndFlush(new Project(name, manager, LocalDate.now(clock))));
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A project with this name already exists");
        }
    }

    @Transactional
    public ActivityItem createActivity(Long managerId, Long projectId, CreateActivityRequest request) {
        Project project = ownedProject(managerId, projectId);
        String number = required(request.number(), 40, "Activity number");
        String name = required(request.name(), 220, "Activity name");
        if (request.startDate() == null || request.dueDate() == null || request.startDate().isAfter(request.dueDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid start and due date");
        }
        if (activities.existsByActivityNumberIgnoreCase(number)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An activity with this number already exists");
        }
        Activity activity = new Activity(number, name, project, ActivityStatus.DRAFT, LocalDate.now(clock));
        activity.setPlannedDates(request.startDate(), request.dueDate());
        try {
            return toActivity(activities.saveAndFlush(activity));
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An activity with this number already exists");
        }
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
                                LocalDate.now(clock)).size()))
                .toList();
    }

    @Transactional
    public ActivityItem assignResponsible(Long managerId, Long projectId, Long activityId,
                                          AssignResponsibleRequest request) {
        if (request.translatorId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a translator");
        }
        ownedProject(managerId, projectId);
        Activity activity = activities.findByIdForUpdate(activityId)
                .filter(value -> value.getProject().getId().equals(projectId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Activity not found"));
        if (activity.getStatus() != ActivityStatus.DRAFT || assignments.existsByActivityIdAndResponsibleTrue(activityId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This activity already has a responsible translator");
        }
        User translator = users.findByIdForUpdate(request.translatorId())
                .filter(user -> user.isActive() && user.getRole() == Role.TRANSLATOR)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an active translator"));
        int activeCount = assignments.findActiveResponsibleActivityIds(translator.getId(), ACTIVE_RESPONSIBLE,
                LocalDate.now(clock)).size();
        if (activeCount >= 5) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This translator already has 5 active responsible activities");
        }
        if (assignments.existsByActivityIdAndTranslatorId(activityId, translator.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This translator is already assigned to the activity");
        }
        assignments.saveAndFlush(new ActivityTranslator(activity, translator, true, LocalDate.now(clock)));
        activity.assignResponsible();
        activities.flush();
        return toActivity(activity);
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
        List<ActivityItem> items = activities.findByProjectIdOrderByCreatedDateDescActivityNumberAsc(project.getId())
                .stream().map(this::toActivity).toList();
        String status = items.isEmpty() ? "NO_ACTIVITIES" : items.stream().allMatch(item -> item.status() == ActivityStatus.COMPLETED)
                ? "COMPLETED" : "ACTIVE";
        return new ProjectItem(project.getId(), project.getProjectName(), project.getCreatedDate(), status, items);
    }

    private ActivityItem toActivity(Activity activity) {
        ActivityTranslator responsible = assignments.findByActivityIdAndResponsibleTrue(activity.getId()).orElse(null);
        return new ActivityItem(activity.getId(), activity.getActivityNumber(), activity.getActivityName(),
                activity.getStatus(), activity.getCreatedDate(), activity.getStartDate(), activity.getDueDate(),
                responsible == null ? null : responsible.getTranslator().getId(),
                responsible == null ? null : responsible.getTranslator().getFullName());
    }

    private String required(String value, int maxLength, String label) {
        if (value == null || value.isBlank() || value.trim().length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " must be 1–" + maxLength + " characters");
        }
        return value.trim();
    }
}
