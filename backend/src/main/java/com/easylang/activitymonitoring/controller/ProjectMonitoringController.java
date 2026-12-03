package com.easylang.activitymonitoring.controller;

import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.ProblemActivitiesResponse;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.TranslatorPerformanceResponse;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.service.ProjectMonitoringService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/project-manager/monitoring")
public class ProjectMonitoringController {
    private final ProjectMonitoringService service;

    public ProjectMonitoringController(ProjectMonitoringService service) {
        this.service = service;
    }

    @GetMapping("/problem-activities")
    public ProblemActivitiesResponse problemActivities(@AuthenticationPrincipal AuthenticatedUser principal) {
        return service.problemActivities(principal.user().getId());
    }

    @GetMapping("/translator-performance")
    public TranslatorPerformanceResponse translatorPerformance(@AuthenticationPrincipal AuthenticatedUser principal) {
        return service.translatorPerformance(principal.user().getId());
    }
}
