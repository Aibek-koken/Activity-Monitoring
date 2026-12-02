package com.easylang.activitymonitoring.service;

import com.easylang.activitymonitoring.dto.ChiefEditorDtos.WorkloadResponse;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.*;
import com.easylang.activitymonitoring.model.Project;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.Review;
import com.easylang.activitymonitoring.model.ReviewKind;
import com.easylang.activitymonitoring.model.ReviewTransfer;
import com.easylang.activitymonitoring.repository.ActivityRepository;
import com.easylang.activitymonitoring.repository.ReviewRepository;
import com.easylang.activitymonitoring.repository.ReviewTransferRepository;
import java.time.Clock;
import com.easylang.activitymonitoring.model.ProjectChiefEditor;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.repository.ProjectChiefEditorRepository;
import com.easylang.activitymonitoring.repository.ProjectRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Example;
import org.springframework.data.domain.ExampleMatcher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class ManagerEditorService {
    private final ProjectRepository projects;
    private final ProjectChiefEditorRepository assignments;
    private final UserRepository users;
    private final ChiefEditorDashboardService dashboard;
    private final ChiefEditorAssignmentService assignmentService;
    private final EntityManager entityManager;
    private final ActivityRepository activities;
    private final ReviewRepository reviews;
    private final ReviewTransferRepository transfers;
    private final Clock businessClock;

    public ManagerEditorService(ProjectRepository projects, ProjectChiefEditorRepository assignments,
                                UserRepository users, ChiefEditorDashboardService dashboard,
                                ChiefEditorAssignmentService assignmentService, EntityManager entityManager,
                                ActivityRepository activities, ReviewRepository reviews,
                                ReviewTransferRepository transfers, Clock businessClock) {
        this.projects = projects;
        this.assignments = assignments;
        this.users = users;
        this.dashboard = dashboard;
        this.assignmentService = assignmentService;
        this.entityManager = entityManager;
        this.activities = activities;
        this.reviews = reviews;
        this.transfers = transfers;
        this.businessClock = businessClock;
    }

    public ManagerProjectsResponse ownedProjects(Long managerId) {
        requireManager(managerId);
        var owned = entityManager.createQuery("""
                select project from Project project
                where project.projectManager.id = :managerId
                order by project.projectName asc, project.id asc
                """, Project.class).setParameter("managerId", managerId).getResultList();
        return new ManagerProjectsResponse(owned.stream()
                .map(project -> new ManagerProject(project.getId(), project.getProjectName())).toList());
    }

    public EditorWorkloadResponse workload(Long managerId) {
        requireManager(managerId);
        return new EditorWorkloadResponse(activeEditors().stream().map(this::toWorkload).toList());
    }

    public ProjectEditorsResponse projectEditors(Long managerId, Long projectId) {
        Project project = requireOwnedProject(managerId, projectId);

        // Scope the existing repository's query-by-example to the project ID.
        // Ignore the primitive responsible flag so both assignment types are returned.
        var probe = new ProjectChiefEditor(project, null, false);
        var matcher = ExampleMatcher.matching()
                .withIgnorePaths("responsible", "responsibleProjectId", "project.projectName",
                        "project.projectManager", "project.createdDate");
        List<ProjectChiefEditor> current = assignments.findAll(Example.of(probe, matcher));
        Set<Long> assignedIds = new HashSet<>();
        current.forEach(value -> assignedIds.add(value.getChiefEditor().getId()));

        List<AssignedEditor> assigned = current.stream()
                .sorted(Comparator.comparing(ProjectChiefEditor::isResponsible).reversed()
                        .thenComparing(value -> value.getChiefEditor().getFullName())
                        .thenComparing(ProjectChiefEditor::getId))
                .map(value -> new AssignedEditor(toWorkload(value.getChiefEditor()), value.isResponsible()))
                .toList();
        List<EditorWorkload> candidates = activeEditors().stream()
                .filter(editor -> !assignedIds.contains(editor.getId()))
                .filter(editor -> !assignments.findAssignedProjects(editor.getId()).isEmpty())
                .map(this::toWorkload)
                .toList();
        return new ProjectEditorsResponse(project.getId(), project.getProjectName(), assigned, candidates);
    }

    @Transactional
    public AssignedEditor assignAdditionalEditor(Long managerId, Long projectId, AssignAdditionalEditorRequest request) {
        Project project = requireOwnedProject(managerId, projectId);
        if (request == null || request.editorId() == null || request.editorId() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A Chief Editor is required");
        }

        // Serialize this workflow for the same project. The existing unique constraint
        // on (project_id, chief_editor_id) also protects against other assignment paths.
        entityManager.lock(project, LockModeType.PESSIMISTIC_WRITE);
        User editor = users.findById(request.editorId())
                .filter(value -> value.getRole() == Role.CHIEF_EDITOR && value.isActive())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chief Editor is unavailable"));
        if (assignments.existsByProjectIdAndChiefEditorId(projectId, editor.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chief Editor is already assigned to this project");
        }
        if (assignments.findAssignedProjects(editor.getId()).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Choose a Chief Editor assigned to another project");
        }
        if (assignments.findByProjectIdAndResponsibleTrue(projectId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Project has no responsible Chief Editor");
        }

        EditorWorkload workload = toWorkload(editor);
        if (workload.capacityStatus() != CapacityStatus.AVAILABLE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chief Editor has no confirmed spare capacity");
        }

        try {
            ProjectChiefEditor assignment = assignmentService.assign(project, editor, false);
            assignments.flush();
            if (assignment.isResponsible()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Chief Editor is already responsible for this project");
            }
            return new AssignedEditor(workload, false);
        } catch (DataIntegrityViolationException conflict) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chief Editor assignment conflicts with an existing assignment", conflict);
        }
    }

    public OpenReviewsResponse openReviews(Long managerId, Long projectId) {
        requireOwnedProject(managerId, projectId);
        List<Review> open = entityManager.createQuery("""
                select review from Review review
                join fetch review.activity activity
                join fetch review.chiefEditor
                where activity.project.id = :projectId and review.result is null
                order by review.submittedAt desc, review.id desc
                """, Review.class).setParameter("projectId", projectId).getResultList();
        return new OpenReviewsResponse(open.stream().filter(this::reviewable)
                .map(review -> new OpenReview(review.getId(), review.getActivity().getId(),
                        review.getActivity().getActivityNumber(), review.getActivity().getActivityName(),
                        review.getCycleNumber(), review.getKind(), review.getChiefEditor().getId(),
                        review.getChiefEditor().getFullName(), review.getExpectedCheckingHours(),
                        review.getSubmittedAt())).toList());
    }

    @Transactional
    public ReviewTransferResponse reassignEditor(Long managerId, Long projectId, Long reviewId,
                                                  ReassignEditorRequest request) {
        requireOwnedProject(managerId, projectId);
        if (request == null || request.editorId() == null || request.editorId() <= 0
                || request.expectedCurrentEditorId() == null || request.expectedCurrentEditorId() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Both editor IDs are required");
        }
        // Fetch only the activity ID, not a potentially stale managed Review before locking.
        Long activityId = entityManager.createQuery("""
                select review.activity.id from Review review
                where review.id = :reviewId and review.activity.project.id = :projectId
                """, Long.class).setParameter("reviewId", reviewId).setParameter("projectId", projectId)
                .getResultStream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        var activity = activities.findByIdForUpdate(activityId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        if (!activity.getProject().getId().equals(projectId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found");
        }
        // Same Activity -> Review order as the existing decision and annotation services.
        Review review = reviews.findByIdAndActivityIdForUpdate(reviewId, activityId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        if (!reviewable(review)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Review is no longer open for checking");
        }
        Long previousEditorId = review.getChiefEditor().getId();
        if (!previousEditorId.equals(request.expectedCurrentEditorId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Review assignment changed; refresh the queue");
        }
        if (previousEditorId.equals(request.editorId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Choose a different editor");
        }
        var assignment = assignments.findByProjectIdAndChiefEditorId(projectId, request.editorId())
                .filter(value -> !value.isResponsible())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "Select an additional Chief Editor assigned to this project"));
        User replacement = assignment.getChiefEditor();
        if (!replacement.isActive() || replacement.getRole() != Role.CHIEF_EDITOR) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chief Editor is unavailable");
        }
        var transferredAt = businessClock.instant();
        review.reassignChiefEditor(replacement);
        reviews.saveAndFlush(review);
        transfers.saveAndFlush(new ReviewTransfer(reviewId, managerId, previousEditorId,
                replacement.getId(), transferredAt));
        return new ReviewTransferResponse(reviewId, previousEditorId, replacement.getId(), managerId, transferredAt);
    }

    private boolean reviewable(Review review) {
        if (!review.isOpen()) return false;
        ActivityStatus status = review.getActivity().getStatus();
        return review.getKind() == ReviewKind.FINAL ? status == ActivityStatus.UNDER_CHECKING
                : status == ActivityStatus.ASSIGNED || status == ActivityStatus.IN_PROGRESS;
    }

    private Project requireOwnedProject(Long managerId, Long projectId) {
        requireManager(managerId);
        return projects.findById(projectId)
                .filter(value -> value.getProjectManager().getId().equals(managerId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    private void requireManager(Long managerId) {
        if (managerId == null || users.findById(managerId)
                .filter(user -> user.isActive() && user.getRole() == Role.PROJECT_MANAGER).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Project Manager access required");
        }
    }

    private List<User> activeEditors() {
        return users.findByRoleAndActiveTrueOrderByFullNameAsc(Role.CHIEF_EDITOR);
    }

    private EditorWorkload toWorkload(User editor) {
        WorkloadResponse workload = dashboard.getWorkload(editor.getId());
        return new EditorWorkload(editor.getId(), editor.getFullName(), editor.getInitials(),
                editor.isActive(), workload, capacityStatus(workload));
    }

    private CapacityStatus capacityStatus(WorkloadResponse workload) {
        if (workload.availableWeeklyHours() == null || workload.remainingHours() == null) {
            return CapacityStatus.UNKNOWN;
        }
        int remaining = workload.remainingHours().signum();
        if (remaining < 0) return CapacityStatus.OVERLOADED;
        if (remaining == 0) return CapacityStatus.FULL;
        return workload.completeForecast() ? CapacityStatus.AVAILABLE : CapacityStatus.UNKNOWN;
    }
}
