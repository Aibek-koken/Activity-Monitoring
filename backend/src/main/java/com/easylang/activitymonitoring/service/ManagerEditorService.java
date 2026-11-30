package com.easylang.activitymonitoring.service;

import com.easylang.activitymonitoring.dto.ChiefEditorDtos.WorkloadResponse;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.*;
import com.easylang.activitymonitoring.model.Project;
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

    public ManagerEditorService(ProjectRepository projects, ProjectChiefEditorRepository assignments,
                                UserRepository users, ChiefEditorDashboardService dashboard,
                                ChiefEditorAssignmentService assignmentService, EntityManager entityManager) {
        this.projects = projects;
        this.assignments = assignments;
        this.users = users;
        this.dashboard = dashboard;
        this.assignmentService = assignmentService;
        this.entityManager = entityManager;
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
