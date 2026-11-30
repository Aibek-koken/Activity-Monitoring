package com.easylang.activitymonitoring.controller;

import com.easylang.activitymonitoring.dto.ManagerEditorDtos.EditorWorkloadResponse;
import com.easylang.activitymonitoring.dto.ManagerEditorDtos.ProjectEditorsResponse;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.service.ManagerEditorService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/project-manager")
public class ManagerEditorController {
    private final ManagerEditorService service;

    public ManagerEditorController(ManagerEditorService service) {
        this.service = service;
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
}
