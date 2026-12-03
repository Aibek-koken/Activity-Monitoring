package com.easylang.activitymonitoring.controller;

import com.easylang.activitymonitoring.dto.ManagerProjectDtos.*;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.service.ManagerProjectService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/project-manager")
public class ManagerProjectController {
    private final ManagerProjectService service;

    public ManagerProjectController(ManagerProjectService service) { this.service = service; }

    @GetMapping("/projects")
    public ProjectList projects(@AuthenticationPrincipal AuthenticatedUser principal) {
        return service.list(principal.user().getId());
    }

    @PostMapping("/projects")
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectItem createProject(@AuthenticationPrincipal AuthenticatedUser principal,
                                     @RequestBody CreateProjectRequest request) {
        return service.createProject(principal.user().getId(), request);
    }

    @GetMapping("/projects/{projectId}")
    public ProjectItem project(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long projectId) {
        return service.project(principal.user().getId(), projectId);
    }

    @PutMapping("/projects/{projectId}")
    public ProjectItem updateProject(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long projectId,
                                     @RequestBody UpdateProjectRequest request) {
        return service.updateProject(principal.user().getId(), projectId, request);
    }

    @PostMapping("/projects/{projectId}/activities")
    @ResponseStatus(HttpStatus.CREATED)
    public ActivityItem createActivity(@AuthenticationPrincipal AuthenticatedUser principal,
                                       @PathVariable Long projectId, @RequestBody CreateActivityRequest request) {
        return service.createActivity(principal.user().getId(), projectId, request);
    }

    @GetMapping("/projects/{projectId}/activities/{activityId}")
    public ActivityItem activity(@AuthenticationPrincipal AuthenticatedUser principal,
                                 @PathVariable Long projectId, @PathVariable Long activityId) {
        return service.activity(principal.user().getId(), projectId, activityId);
    }

    @PutMapping("/projects/{projectId}/activities/{activityId}")
    public ActivityItem updateActivity(@AuthenticationPrincipal AuthenticatedUser principal,
                                       @PathVariable Long projectId, @PathVariable Long activityId,
                                       @RequestBody UpdateActivityRequest request) {
        return service.updateActivity(principal.user().getId(), projectId, activityId, request);
    }

    @GetMapping("/translators")
    public List<TranslatorOption> translators() { return service.translators(); }

    @GetMapping("/chief-editors")
    public List<ChiefEditorOption> chiefEditors() { return service.chiefEditors(); }

    @PutMapping("/projects/{projectId}/editors")
    public ProjectItem setProjectEditors(@AuthenticationPrincipal AuthenticatedUser principal,
                                         @PathVariable Long projectId,
                                         @RequestBody AssignProjectEditorsRequest request) {
        return service.setProjectEditors(principal.user().getId(), projectId, request);
    }

    @PostMapping("/projects/{projectId}/activities/{activityId}/responsible")
    public ActivityItem assign(@AuthenticationPrincipal AuthenticatedUser principal,
                               @PathVariable Long projectId, @PathVariable Long activityId,
                               @RequestBody AssignResponsibleRequest request) {
        return service.assignResponsible(principal.user().getId(), projectId, activityId, request);
    }

    @PostMapping("/projects/{projectId}/activities/{activityId}/team")
    public ActivityItem assignInitialTeam(@AuthenticationPrincipal AuthenticatedUser principal,
                                          @PathVariable Long projectId, @PathVariable Long activityId,
                                          @RequestBody AssignInitialTeamRequest request) {
        return service.assignInitialTeam(principal.user().getId(), projectId, activityId, request);
    }

    @PostMapping("/projects/{projectId}/activities/{activityId}/assistants")
    public ActivityItem addAssistant(@AuthenticationPrincipal AuthenticatedUser principal,
                                     @PathVariable Long projectId, @PathVariable Long activityId,
                                     @RequestBody AssignAssistantRequest request) {
        return service.addAssistant(principal.user().getId(), projectId, activityId, request);
    }

    @DeleteMapping("/projects/{projectId}/activities/{activityId}/assistants/{translatorId}")
    public ActivityItem removeAssistant(@AuthenticationPrincipal AuthenticatedUser principal,
                                        @PathVariable Long projectId, @PathVariable Long activityId,
                                        @PathVariable Long translatorId) {
        return service.removeAssistant(principal.user().getId(), projectId, activityId, translatorId);
    }
}
