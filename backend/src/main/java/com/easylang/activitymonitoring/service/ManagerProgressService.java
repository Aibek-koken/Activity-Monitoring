package com.easylang.activitymonitoring.service;

import com.easylang.activitymonitoring.dto.ManagerProgressDtos.ActivityProgressResponse;
import com.easylang.activitymonitoring.dto.ManagerProgressDtos.ActivitySummary;
import com.easylang.activitymonitoring.dto.ManagerProgressDtos.ActivitiesResponse;
import com.easylang.activitymonitoring.dto.ManagerProgressDtos.LatestEstimate;
import com.easylang.activitymonitoring.model.Activity;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.repository.ManagerProgressRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class ManagerProgressService {
    private final ManagerProgressRepository progress;
    private final UserRepository users;

    public ManagerProgressService(ManagerProgressRepository progress, UserRepository users) {
        this.progress = progress;
        this.users = users;
    }

    public ActivitiesResponse activities(Long managerId) {
        requireManager(managerId);
        return new ActivitiesResponse(progress.findOwnedActivities(managerId).stream()
                .map(this::summary).toList());
    }

    public ActivityProgressResponse activityProgress(Long managerId, Long activityId) {
        requireManager(managerId);
        Activity activity = progress.findOwnedActivity(managerId, activityId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Activity not found"));
        var totals = progress.summarizeRecords(managerId, activityId);
        var history = progress.findLatestEstimate(managerId, activityId, PageRequest.of(0, 52)).stream()
                .map(value -> new LatestEstimate(value.getRemainingTextVolume(),
                        value.getCompletedVolumeSnapshot() == null ? null : value.getCompletedVolumeSnapshot().add(value.getRemainingTextVolume()),
                        value.getCompletedVolumeSnapshot() != null,
                        value.getWeekStartDate(), value.getUpdatedAt()))
                .toList();
        var estimate = history.stream().findFirst().orElse(null);
        return new ActivityProgressResponse(summary(activity), totals.getWorkedHours(),
                totals.getTranslatedVolume(), totals.getReworkVolume(), totals.getRecordCount(),
                totals.getKnownHoursRecordCount(), totals.getRecordCount() - totals.getKnownHoursRecordCount(),
                totals.getReportingTranslatorCount(), totals.getLastRecordDate(), estimate, history);
    }

    private ActivitySummary summary(Activity activity) {
        return new ActivitySummary(activity.getId(), activity.getActivityNumber(), activity.getActivityName(),
                activity.getProject().getId(), activity.getProject().getProjectName(),
                activity.getStatus(), activity.getCreatedDate(), activity.getVolumeUnit(), activity.getVolumeUnit().plural());
    }

    private void requireManager(Long managerId) {
        users.findById(managerId)
                .filter(user -> user.isActive() && user.getRole() == Role.PROJECT_MANAGER)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Project Manager access required"));
    }
}
