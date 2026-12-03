package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.VolumeUnit;
import java.time.LocalDate;
import java.util.List;
import java.math.BigDecimal;

public final class ProjectManagerDtos {
    private ProjectManagerDtos() {}

    public record DashboardResponse(List<TranslatorResponse> translators, List<ActivityAssignmentResponse> assignments) {}
    public record TranslatorResponse(Long id, String name, String initials, boolean available, int openActivities) {}
    public record ActivityAssignmentResponse(Long activityId, Long projectId, String activityNumber, String activityName,
            String projectName, ActivityStatus status, List<AssignedTranslatorResponse> translators) {}
    public record AssignedTranslatorResponse(Long translatorId, String translatorName,
            boolean responsible, LocalDate assignedDate) {}
    public record ReplaceTranslatorRequest(Long translatorId) {}
    public record ChiefEditorResponse(Long id, String name, String initials, long openReviews,
                                      BigDecimal expectedHours, boolean assigned, boolean responsible,
                                      BigDecimal weeklyAvailabilityHours, long reviewsWithoutEstimate) {}
    public record ChiefEditorRosterResponse(List<ChiefEditorResponse> assignedEditors,
                                            List<ChiefEditorResponse> availableEditors,
                                            List<OpenReviewResponse> openReviews) {}
    public record OpenReviewResponse(Long reviewId, Long currentEditorId, String activityNumber, String activityName,
                                     String currentEditorName) {}
    public record AssignChiefEditorRequest(Long chiefEditorId) {}
    public record ReassignReviewRequest(Long chiefEditorId) {}
    public record ActivityProgressResponse(Long activityId, BigDecimal completedVolume,
                                           BigDecimal knownHours, long workRecordCount,
                                           BigDecimal remainingVolume, LocalDate estimateDate,
                                           BigDecimal estimatedTotalVolume, boolean historicalEstimateAvailable,
                                           VolumeUnit volumeUnit, String volumeUnitLabel) {}
}
