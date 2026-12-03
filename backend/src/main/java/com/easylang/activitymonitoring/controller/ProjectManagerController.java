package com.easylang.activitymonitoring.controller;

import com.easylang.activitymonitoring.dto.ProjectManagerDtos.DashboardResponse;
import com.easylang.activitymonitoring.dto.ProjectManagerDtos.ReplaceTranslatorRequest;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.service.ProjectManagerService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PostMapping;

@RestController
@RequestMapping("/api/v1/project-manager")
public class ProjectManagerController {
    private final ProjectManagerService service;

    public ProjectManagerController(ProjectManagerService service) { this.service = service; }

    @GetMapping("/dashboard")
    public DashboardResponse dashboard(@AuthenticationPrincipal AuthenticatedUser principal) {
        return service.dashboard(principal.user().getId());
    }

    @PutMapping("/activities/{activityId}/responsible-translator")
    public void replaceTranslator(@AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId, @RequestBody ReplaceTranslatorRequest request) {
        if (request.translatorId() == null) throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.BAD_REQUEST, "Translator is required");
        service.replaceTranslator(principal.user().getId(), activityId, request);
    }

    @GetMapping("/projects/{projectId}/chief-editors")
    public com.easylang.activitymonitoring.dto.ProjectManagerDtos.ChiefEditorRosterResponse chiefEditors(
            @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long projectId) {
        return service.chiefEditors(principal.user().getId(), projectId);
    }

    @PostMapping("/projects/{projectId}/additional-editors")
    public void assignAdditionalEditor(@AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long projectId,
            @RequestBody com.easylang.activitymonitoring.dto.ProjectManagerDtos.AssignChiefEditorRequest request) {
        if (request == null) throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.BAD_REQUEST, "Chief Editor is required");
        service.assignAdditionalEditor(principal.user().getId(), projectId, request.chiefEditorId());
    }

    @PostMapping("/projects/{projectId}/reviews/{reviewId}/reassign-editor")
    public void reassignReview(@AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long projectId, @PathVariable Long reviewId,
            @RequestBody com.easylang.activitymonitoring.dto.ProjectManagerDtos.ReassignReviewRequest request) {
        if (request == null) throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.BAD_REQUEST, "Chief Editor is required");
        service.reassignOpenReview(principal.user().getId(), projectId, reviewId, request.chiefEditorId());
    }

    @GetMapping("/activities/{activityId}/progress")
    public com.easylang.activitymonitoring.dto.ProjectManagerDtos.ActivityProgressResponse progress(
            @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long activityId) {
        return service.progress(principal.user().getId(), activityId);
    }
}
