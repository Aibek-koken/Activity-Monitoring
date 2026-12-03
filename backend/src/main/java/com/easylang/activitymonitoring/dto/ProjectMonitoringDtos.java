package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.VolumeUnit;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class ProjectMonitoringDtos {
    private ProjectMonitoringDtos() {}

    /** Ordered from least to most urgent. */
    public enum Severity { MEDIUM, HIGH }

    public record RiskSignal(String code, Severity severity, String message) {}

    public record ProblemRules(int noWorkDays, int lowProgressMinDays, BigDecimal lowProgressPercent,
                               BigDecimal risingEstimatePercent, BigDecimal risingEstimateMinimum) {}

    public record ProblemActivityResponse(Long activityId, Long projectId, String activityNumber,
                                          String activityName, String projectName, ActivityStatus status,
                                          VolumeUnit volumeUnit, String volumeUnitLabel,
                                          String responsibleTranslatorName, long daysSinceAssigned,
                                          BigDecimal completedVolume, BigDecimal estimatedTotalVolume,
                                          BigDecimal previousEstimatedTotalVolume, BigDecimal progressPercent,
                                          Severity severity, List<RiskSignal> signals) {}

    public record ProblemActivitiesResponse(LocalDate asOf, long monitoredActivities, ProblemRules rules,
                                            List<ProblemActivityResponse> activities) {}

    public record PerformanceRules(BigDecimal minimumTimedHours, BigDecimal slowPacePercentOfMedian,
                                   int minimumDecisionsForRate, BigDecimal correctionRatePercent,
                                   BigDecimal redoPercent) {}

    public record TranslatorPerformanceResponseRow(Long translatorId, String translatorName, String initials,
                                                   boolean currentlyAssigned,
                                                   VolumeUnit volumeUnit, String volumeUnitLabel,
                                                   BigDecimal translatedVolume, BigDecimal timedHours,
                                                   BigDecimal pacePerHour, BigDecimal teamMedianPace,
                                                   long decidedReviews, long correctionRequests,
                                                   BigDecimal correctionRatePercent, long flaggedMarks,
                                                   long pagesToRedo, BigDecimal redoPercent,
                                                   Severity severity, List<RiskSignal> flags) {}

    public record TranslatorPerformanceResponse(LocalDate asOf, PerformanceRules rules,
                                                List<TranslatorPerformanceResponseRow> translators) {}
}
