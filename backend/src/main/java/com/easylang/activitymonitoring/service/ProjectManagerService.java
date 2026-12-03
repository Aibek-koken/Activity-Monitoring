package com.easylang.activitymonitoring.service;

import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ActivityAssignmentResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.AssignedTranslatorResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.DashboardResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ReplaceTranslatorRequest;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.TranslatorResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ChiefEditorResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ChiefEditorRosterResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.OpenReviewResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ActivityProgressResponse;
import com.easylang.activitymonitoring.model.Project;
import com.easylang.activitymonitoring.model.ProjectChiefEditor;
import com.easylang.activitymonitoring.model.Review;
import com.easylang.activitymonitoring.model.ReviewReassignment;
import com.easylang.activitymonitoring.repository.ActivityRepository;
import com.easylang.activitymonitoring.repository.ProjectRepository;
import com.easylang.activitymonitoring.repository.ProjectChiefEditorRepository;
import com.easylang.activitymonitoring.repository.ReviewRepository;
import com.easylang.activitymonitoring.repository.ReviewReassignmentRepository;
import com.easylang.activitymonitoring.repository.WeeklyEstimateRepository;
import com.easylang.activitymonitoring.repository.WorkRecordRepository;
import com.easylang.activitymonitoring.repository.ChiefEditorAvailabilityRepository;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.ActivityTranslator;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.repository.ActivityTranslatorRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import java.time.LocalDate;
import java.time.Instant;
import java.math.BigDecimal;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProjectManagerService {
    private final ActivityTranslatorRepository assignments;
    private final UserRepository users;
    private final ProjectRepository projects;
    private final ActivityRepository activities;
    private final ProjectChiefEditorRepository chiefEditorAssignments;
    private final ReviewRepository reviews;
    private final ReviewReassignmentRepository reassignmentHistory;
    private final WorkRecordRepository workRecords;
    private final WeeklyEstimateRepository estimates;
    private final ChiefEditorAssignmentService editorAssignmentService;
    private final ChiefEditorAvailabilityRepository availability;

    public ProjectManagerService(ActivityTranslatorRepository assignments, UserRepository users,
            ProjectRepository projects, ActivityRepository activities,
            ProjectChiefEditorRepository chiefEditorAssignments, ReviewRepository reviews,
            ReviewReassignmentRepository reassignmentHistory, WorkRecordRepository workRecords,
            WeeklyEstimateRepository estimates, ChiefEditorAssignmentService editorAssignmentService,
            ChiefEditorAvailabilityRepository availability) {
        this.assignments = assignments;
        this.users = users;
        this.projects = projects;
        this.activities = activities;
        this.chiefEditorAssignments = chiefEditorAssignments;
        this.reviews = reviews;
        this.reassignmentHistory = reassignmentHistory;
        this.workRecords = workRecords;
        this.estimates = estimates;
        this.editorAssignmentService = editorAssignmentService;
        this.availability = availability;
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
                    return new TranslatorResponse(user.getId(), user.getFullName(), user.getInitials(), open == 0, open);
                }).toList();
        Map<Long, List<ActivityTranslator>> byActivity = managerAssignments.stream().collect(
                Collectors.groupingBy(a -> a.getActivity().getId(), LinkedHashMap::new, Collectors.toList()));
        List<ActivityAssignmentResponse> rows = byActivity.values().stream().map(activityAssignments -> {
            var activity = activityAssignments.get(0).getActivity();
            List<AssignedTranslatorResponse> assignedTranslators = activityAssignments.stream()
                    .map(a -> new AssignedTranslatorResponse(a.getTranslator().getId(),
                            a.getTranslator().getFullName(), a.isResponsible(), a.getAssignedDate()))
                    .toList();
            return new ActivityAssignmentResponse(activity.getId(), activity.getProject().getId(), activity.getActivityNumber(),
                    activity.getActivityName(), activity.getProject().getProjectName(), activity.getStatus(),
                    assignedTranslators);
        }).toList();
        return new DashboardResponse(translators, rows);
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
        boolean hasConflictingWork = assignments.findForProjectManager(managerId).stream()
                .anyMatch(a -> a.getTranslator().getId().equals(replacement.getId())
                        && !a.getActivity().getId().equals(activityId)
                        && isOpen(a.getActivity().getStatus()));
        if (hasConflictingWork) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Translator has active assigned activities");
        }
        ActivityTranslator existing = assignments.findByActivityIdAndTranslatorId(activityId, replacement.getId())
                .orElse(null);
        if (existing == null) {
            assignments.deleteAll(activityAssignments.stream().filter(ActivityTranslator::isResponsible).toList());
            assignments.flush();
            assignments.save(new ActivityTranslator(current.getActivity(), replacement, true, LocalDate.now()));
            return;
        }

        activityAssignments.stream()
                .filter(ActivityTranslator::isResponsible)
                .filter(previous -> !previous.getId().equals(existing.getId()))
                .forEach(assignments::delete);
        assignments.flush();
        existing.setResponsible(true);
    }

    @Transactional(readOnly = true)
    public ChiefEditorRosterResponse chiefEditors(Long managerId, Long projectId) {
        Project project = ownedProject(managerId, projectId);
        List<ProjectChiefEditor> assigned = chiefEditorAssignments.findProjectAssignments(projectId);
        var assignedIds = assigned.stream().map(a -> a.getChiefEditor().getId()).collect(Collectors.toSet());
        List<ChiefEditorResponse> assignedRows = assigned.stream()
                .map(a -> chiefEditorRow(a.getChiefEditor(), true, a.isResponsible())).toList();
        var alreadyWorkingElsewhere = chiefEditorAssignments.findChiefEditorIdsAssignedToOtherProjects(projectId);
        List<ChiefEditorResponse> availableRows = users.findByRoleAndActiveTrueOrderByFullNameAsc(Role.CHIEF_EDITOR)
                .stream().filter(editor -> !assignedIds.contains(editor.getId())
                        && alreadyWorkingElsewhere.contains(editor.getId()))
                .map(editor -> chiefEditorRow(editor, false, false))
                .filter(this::hasConfirmedCapacity).toList();
        List<OpenReviewResponse> open = reviews.findOpenByProjectId(project.getId()).stream()
                .map(review -> new OpenReviewResponse(review.getId(), review.getChiefEditor().getId(),
                        review.getActivity().getActivityNumber(),
                        review.getActivity().getActivityName(), review.getChiefEditor().getFullName())).toList();
        return new ChiefEditorRosterResponse(assignedRows, availableRows, open);
    }

    @Transactional
    public void assignAdditionalEditor(Long managerId, Long projectId, Long chiefEditorId) {
        Project project = ownedProject(managerId, projectId);
        if (chiefEditorId == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chief Editor is required");
        User editor = users.findById(chiefEditorId)
                .filter(user -> user.isActive() && user.getRole() == Role.CHIEF_EDITOR)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chief Editor is unavailable"));
        if (!chiefEditorAssignments.findChiefEditorIdsAssignedToOtherProjects(projectId).contains(chiefEditorId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an editor assigned to another project");
        }
        if (!hasConfirmedCapacity(chiefEditorRow(editor, false, false))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The editor does not have confirmed free capacity");
        }
        if (chiefEditorAssignments.existsByProjectIdAndChiefEditorId(projectId, chiefEditorId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chief Editor is already assigned to this project");
        }
        editorAssignmentService.assign(project, editor, false);
    }

    @Transactional
    public void reassignOpenReview(Long managerId, Long projectId, Long reviewId, Long chiefEditorId) {
        ownedProject(managerId, projectId);
        Review review = reviews.findByIdAndProjectIdForUpdate(reviewId, projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        if (!review.isOpen()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Closed reviews cannot be reassigned");
        if (chiefEditorId == null || !chiefEditorAssignments.existsByProjectIdAndChiefEditorId(projectId, chiefEditorId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an editor assigned to this project");
        }
        User replacement = users.findById(chiefEditorId)
                .filter(user -> user.isActive() && user.getRole() == Role.CHIEF_EDITOR)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chief Editor is unavailable"));
        User previous = review.getChiefEditor();
        if (previous.getId().equals(replacement.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a different Chief Editor");
        }
        review.reassignChiefEditor(replacement);
        reassignmentHistory.save(new ReviewReassignment(review,
                users.findById(managerId).orElseThrow(), previous, replacement, Instant.now()));
    }

    @Transactional(readOnly = true)
    public ActivityProgressResponse progress(Long managerId, Long activityId) {
        var activity = activities.findByIdAndProjectManagerId(activityId, managerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Activity not found"));
        BigDecimal volume = workRecords.sumActivityTranslatedVolume(activityId);
        BigDecimal hours = workRecords.sumActivityKnownWorkHours(activityId);
        var latest = estimates.findByActivityIdOrderByWeekStartDateDesc(activityId).stream().findFirst().orElse(null);
        boolean hasHistorical = latest != null && latest.getCompletedVolumeSnapshot() != null;
        BigDecimal estimatedTotal = hasHistorical
                ? latest.getCompletedVolumeSnapshot().add(latest.getRemainingTextVolume()) : null;
        return new ActivityProgressResponse(activity.getId(), volume, hours,
                workRecords.countByActivityId(activityId), latest == null ? null : latest.getRemainingTextVolume(),
                latest == null ? null : latest.getWeekStartDate(), estimatedTotal, hasHistorical,
                activity.getVolumeUnit(), activity.getVolumeUnit().plural());
    }

    private ChiefEditorResponse chiefEditorRow(User editor, boolean assigned, boolean responsible) {
        var declaredAvailability = availability.findById(editor.getId()).orElse(null);
        return new ChiefEditorResponse(editor.getId(), editor.getFullName(), editor.getInitials(),
                reviews.countOpenByChiefEditor(editor.getId()),
                reviews.sumOpenExpectedHoursByChiefEditor(editor.getId()), assigned, responsible,
                declaredAvailability == null ? null : declaredAvailability.getWeeklyHours(),
                reviews.countOpenReviewsWithoutEstimate(editor.getId()));
    }

    private boolean hasConfirmedCapacity(ChiefEditorResponse editor) {
        return editor.weeklyAvailabilityHours() != null && editor.reviewsWithoutEstimate() == 0
                && editor.expectedHours().compareTo(editor.weeklyAvailabilityHours()) < 0;
    }

    private Project ownedProject(Long managerId, Long projectId) {
        return projects.findById(projectId).filter(project -> project.getProjectManager().getId().equals(managerId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    private boolean isOpen(ActivityStatus status) {
        return status != ActivityStatus.FINISHED && status != ActivityStatus.UNDER_CHECKING
                && status != ActivityStatus.CORRECTED && status != ActivityStatus.COMPLETED;
    }
}
