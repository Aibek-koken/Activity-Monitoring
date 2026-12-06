package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.VolumeUnit;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class ManagerProgressDtos {
    private ManagerProgressDtos() {}

    public record ActivitySummary(Long activityId, String activityNumber, String activityName,
                                  Long projectId, String projectName, ActivityStatus status,
                                  LocalDate createdDate, VolumeUnit volumeUnit, String volumeUnitLabel) {}

    public record ActivitiesResponse(List<ActivitySummary> activities) {}

    public record LatestEstimate(BigDecimal remainingVolume, BigDecimal estimatedTotalVolume,
                                 boolean historicalEstimateAvailable, LocalDate weekStartDate, Instant updatedAt) {}

    // Volumes are reported pages, not verified unique translated text. Null means no data.
    public record ActivityProgressResponse(
            ActivitySummary activity,
            BigDecimal workedHours,
            BigDecimal translatedVolume,
            BigDecimal reworkVolume,
            long workRecordCount,
            long knownHoursRecordCount,
            long missingHoursRecordCount,
            long reportingTranslatorCount,
            LocalDate lastRecordDate,
            LatestEstimate latestEstimate,
            List<LatestEstimate> estimateHistory
    ) {}
}
