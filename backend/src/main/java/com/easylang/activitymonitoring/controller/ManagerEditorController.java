package com.easylang.activitymonitoring.controller;

import com.easylang.activitymonitoring.dto.ManagerEditorDtos.AssignAdditionalEditorRequest;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.OpenReviewsResponse;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.ReassignEditorRequest;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.ReviewTransferResponse;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.AssignedEditor;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.ManagerProjectsResponse;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.EditorWorkloadResponse;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.ProjectEditorsResponse;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.service.ManagerEditorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/project-manager")
public class ManagerEditorController {
    private final ManagerEditorService service;

    public ManagerEditorController(ManagerEditorService service) {
        this.service = service;
    }

    @GetMapping("/chief-editors/projects")
    public ManagerProjectsResponse projects(@AuthenticationPrincipal AuthenticatedUser principal) {
        return service.ownedProjects(principal.user().getId());
    }

    @GetMapping("/chief-editors/workload")
    public EditorWorkloadResponse workload(@AuthenticationPrincipal AuthenticatedUser principal) {
        return service.workload(principal.user().getId());
    }

    @GetMapping("/projects/{projectId}/additional-editors")
    public ProjectEditorsResponse projectEditors(@AuthenticationPrincipal AuthenticatedUser principal,
                                                 @PathVariable Long projectId) {
        return service.projectEditors(principal.user().getId(), projectId);
    }

    @PostMapping("/projects/{projectId}/additional-editors")
    @ResponseStatus(HttpStatus.CREATED)
    public AssignedEditor assignAdditionalEditor(@AuthenticationPrincipal AuthenticatedUser principal,
                                                  @PathVariable Long projectId,
                                                  @Valid @RequestBody AssignAdditionalEditorRequest request) {
        return service.assignAdditionalEditor(principal.user().getId(), projectId, request);
    }
    @GetMapping("/projects/{projectId}/reviews/open")
    public OpenReviewsResponse openReviews(@AuthenticationPrincipal AuthenticatedUser principal,
                                          @PathVariable Long projectId) {
        return service.openReviews(principal.user().getId(), projectId);
    }

    @PostMapping("/projects/{projectId}/reviews/{reviewId}/reassign-editor")
    public ReviewTransferResponse reassignEditor(@AuthenticationPrincipal AuthenticatedUser principal,
                                                  @PathVariable Long projectId, @PathVariable Long reviewId,
                                                  @Valid @RequestBody ReassignEditorRequest request) {
        return service.reassignEditor(principal.user().getId(), projectId, reviewId, request);
    }
}

