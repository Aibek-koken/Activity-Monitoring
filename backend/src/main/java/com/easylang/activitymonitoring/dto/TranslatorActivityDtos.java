package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.model.ActivityStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class TranslatorActivityDtos {
    private TranslatorActivityDtos() {
    }

    public record ActivityListResponse(List<ActivitySummaryResponse> activities) {
    }

    public record ActivitySummaryResponse(
            Long id,
            String activityNumber,
            String activityName,
            String projectName,
            ActivityStatus status,
            boolean responsible,
            LocalDate assignedDate,
            ProgressResponse progress,
            boolean newAssignment,
            Instant attentionAt,
            boolean weeklyVersionUnderChecking
    ) {
    }

    public record ActivityDetailResponse(
            Long id,
            String activityNumber,
            String activityName,
            String projectName,
            ActivityStatus status,
            boolean responsible,
            LocalDate assignedDate,
            LocalDate createdDate,
            ProgressResponse progress,
            List<WorkRecordResponse> workRecords,
            CurrentWeekResponse currentWeek,
            WeeklyEstimateResponse currentWeekEstimate,
            List<WeeklyEstimateResponse> weeklyEstimates,
            ReworkSummaryResponse rework,
            ActivityPermissionsResponse permissions
    ) {
    }

    public record ReworkSummaryResponse(
            Integer correctionReviewId,
            Integer correctionPages,
            BigDecimal reworkRecordedPages,
            BigDecimal outstandingReworkPages,
            BigDecimal remainingPages,
            BigDecimal totalRemainingPages,
            boolean hasWeeklyEstimate
    ) {
    }

    public record CurrentWeekResponse(LocalDate startDate, LocalDate endDate) {
    }

    public record WeeklyEstimateResponse(
            Long id,
            LocalDate weekStartDate,
            BigDecimal remainingTextVolume,
            Instant updatedAt
    ) {
    }

    public record ActivityPermissionsResponse(
            boolean canEditWorkRecords,
            boolean canEditWeeklyEstimate,
            boolean canFinish,
            boolean canSubmitForChecking,
            boolean canSubmitWeeklyVersion,
            boolean hasResponsibleChiefEditor,
            boolean hasOpenReview,
            boolean hasOutstandingRework
    ) {
    }

    public record SaveWeeklyEstimateRequest(
            @NotNull(message = "Remaining volume is required")
            @DecimalMin(value = "0.00", message = "Remaining volume cannot be negative")
            @Digits(integer = 12, fraction = 2, message = "Remaining volume can have up to 2 decimal places")
            BigDecimal remainingTextVolume
    ) {
    }

    public record ProgressResponse(
            BigDecimal totalTranslatedVolume,
            long recordCount,
            LocalDate lastRecordDate
    ) {
    }

    public record WorkRecordResponse(
            Long id,
            LocalDate recordDate,
            BigDecimal translatedVolume,
            BigDecimal reworkPages,
            BigDecimal workHours
    ) {
    }

    public record CreateWorkRecordRequest(
            @NotNull(message = "Record date is required")
            LocalDate recordDate,

            @NotNull(message = "Translated pages are required")
            @DecimalMin(value = "0.00", message = "Translated pages cannot be negative")
            @DecimalMax(value = "1000.00", message = "Translated volume must be 1,000.00 or less")
            @Digits(integer = 4, fraction = 2, message = "Translated volume can have up to 2 decimal places")
            BigDecimal translatedVolume,

            @DecimalMin(value = "0.00", message = "Work hours cannot be negative")
            @DecimalMax(value = "24.00", message = "Work hours must be 24.00 or less")
            @Digits(integer = 2, fraction = 2, message = "Work hours can have up to 2 decimal places")
            BigDecimal workHours,

            @DecimalMin(value = "0.00", message = "Rework pages cannot be negative")
            @DecimalMax(value = "1000.00", message = "Rework pages must be 1000.00 or less")
            @Digits(integer = 4, fraction = 2, message = "Rework pages can have up to 2 decimal places")
            BigDecimal reworkPages
    ) {
    }

    public record UpdateWorkRecordRequest(
            @NotNull(message = "Translated pages are required")
            @DecimalMin(value = "0.00", message = "Translated pages cannot be negative")
            @DecimalMax(value = "1000.00", message = "Translated volume must be 1,000.00 or less")
            @Digits(integer = 4, fraction = 2, message = "Translated volume can have up to 2 decimal places")
            BigDecimal translatedVolume,

            @DecimalMin(value = "0.00", message = "Work hours cannot be negative")
            @DecimalMax(value = "24.00", message = "Work hours must be 24.00 or less")
            @Digits(integer = 2, fraction = 2, message = "Work hours can have up to 2 decimal places")
            BigDecimal workHours,

            @DecimalMin(value = "0.00", message = "Rework pages cannot be negative")
            @DecimalMax(value = "1000.00", message = "Rework pages must be 1000.00 or less")
            @Digits(integer = 4, fraction = 2, message = "Rework pages can have up to 2 decimal places")
            BigDecimal reworkPages,
            Long editRequestId
    ) {
        public UpdateWorkRecordRequest(BigDecimal translatedVolume, BigDecimal workHours, BigDecimal reworkPages) {
            this(translatedVolume, workHours, reworkPages, null);
        }
    }
}
