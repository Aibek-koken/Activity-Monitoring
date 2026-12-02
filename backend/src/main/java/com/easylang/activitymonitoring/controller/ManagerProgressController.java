package com.easylang.activitymonitoring.controller;

import com.easylang.activitymonitoring.dto.ManagerProgressDtos.ActivitiesResponse;
import com.easylang.activitymonitoring.dto.ManagerProgressDtos.ActivityProgressResponse;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.service.ManagerProgressService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/project-manager/activities")
public class ManagerProgressController {
    private final ManagerProgressService service;

    public ManagerProgressController(ManagerProgressService service) {
        this.service = service;
    }

    @GetMapping
    public ActivitiesResponse activities(@AuthenticationPrincipal AuthenticatedUser principal) {
        return service.activities(principal.user().getId());
    }

    @GetMapping("/{activityId}/progress")
    public ActivityProgressResponse progress(@AuthenticationPrincipal AuthenticatedUser principal,
                                              @PathVariable Long activityId) {
        return service.activityProgress(principal.user().getId(), activityId);
    }
}
