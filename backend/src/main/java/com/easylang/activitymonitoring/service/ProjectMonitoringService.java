package com.easylang.activitymonitoring.service;

import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.PerformanceRules;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.ProblemActivitiesResponse;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.ProblemActivityResponse;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.ProblemRules;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.RiskSignal;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.Severity;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.TranslatorPerformanceResponse;
import com.easylang.activitymonitoring.dto.ProjectMonitoringDtos.TranslatorPerformanceResponseRow;
import com.easylang.activitymonitoring.model.Activity;
import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.ActivityTranslator;
import com.easylang.activitymonitoring.model.ReviewResult;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.model.VolumeUnit;
import com.easylang.activitymonitoring.model.WeeklyEstimate;
import com.easylang.activitymonitoring.repository.ActivityTranslatorRepository;
import com.easylang.activitymonitoring.repository.ReviewAnnotationRepository;
import com.easylang.activitymonitoring.repository.ReviewRepository;
import com.easylang.activitymonitoring.repository.UserRepository;
import com.easylang.activitymonitoring.repository.WeeklyEstimateRepository;
import com.easylang.activitymonitoring.repository.WorkRecordRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Read-only monitoring for Project Managers: flags activities that look problematic (US-34) and
 * translators whose mistakes or pace deserve attention (US-35).
 *
 * <p>All thresholds are named constants and are returned with every response so the UI can explain
 * why something was flagged. Volumes are only ever compared within the same {@link VolumeUnit}.
 */
@Service
public class ProjectMonitoringService {
    // --- Problematic activities (US-34) ---
    static final int NO_WORK_DAYS = 7;
    static final int LOW_PROGRESS_MIN_DAYS = 14;
    static final BigDecimal LOW_PROGRESS_PERCENT = new BigDecimal("15");
    static final BigDecimal VERY_LOW_PROGRESS_PERCENT = new BigDecimal("5");
    static final BigDecimal RISING_ESTIMATE_RATIO = new BigDecimal("0.05");
    static final BigDecimal RISING_ESTIMATE_MINIMUM = new BigDecimal("1.00");
    static final BigDecimal LARGE_RISE_RATIO = new BigDecimal("0.25");

    // --- Translator performance (US-35) ---
    static final BigDecimal MINIMUM_TIMED_HOURS = new BigDecimal("8");
    static final BigDecimal SLOW_PACE_RATIO = new BigDecimal("0.60");
    static final BigDecimal VERY_SLOW_PACE_RATIO = new BigDecimal("0.40");
    static final int MINIMUM_DECISIONS_FOR_RATE = 2;
    static final BigDecimal CORRECTION_RATE_PERCENT = new BigDecimal("50");
    static final BigDecimal VERY_HIGH_CORRECTION_RATE_PERCENT = new BigDecimal("75");
    static final BigDecimal REDO_PERCENT = new BigDecimal("20");
    static final BigDecimal VERY_HIGH_REDO_PERCENT = new BigDecimal("40");

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final ActivityTranslatorRepository assignments;
    private final WorkRecordRepository workRecords;
    private final WeeklyEstimateRepository estimates;
    private final ReviewRepository reviews;
    private final ReviewAnnotationRepository annotations;
    private final UserRepository users;
    private final Clock businessClock;

    public ProjectMonitoringService(ActivityTranslatorRepository assignments, WorkRecordRepository workRecords,
                                    WeeklyEstimateRepository estimates, ReviewRepository reviews,
                                    ReviewAnnotationRepository annotations, UserRepository users,
                                    Clock businessClock) {
        this.assignments = assignments;
        this.workRecords = workRecords;
        this.estimates = estimates;
        this.reviews = reviews;
        this.annotations = annotations;
        this.users = users;
        this.businessClock = businessClock;
    }

    // ------------------------------------------------------------------ US-34

    @Transactional(readOnly = true)
    public ProblemActivitiesResponse problemActivities(Long managerId) {
        LocalDate today = LocalDate.now(businessClock);
        Map<Long, List<ActivityTranslator>> open = new LinkedHashMap<>();
        assignments.findForProjectManager(managerId).stream()
                .collect(Collectors.groupingBy(a -> a.getActivity().getId(), LinkedHashMap::new, Collectors.toList()))
                .forEach((activityId, list) -> {
                    if (isOpen(list.get(0).getActivity().getStatus())) open.put(activityId, list);
                });
        if (open.isEmpty()) {
            return new ProblemActivitiesResponse(today, 0, problemRules(), List.of());
        }

        Map<Long, BigDecimal> completed = new HashMap<>();
        Map<Long, Long> recordCounts = new HashMap<>();
        for (var fact : workRecords.findRecordFacts(open.keySet())) {
            completed.merge(fact.getActivityId(), nz(fact.getTranslatedVolume()), BigDecimal::add);
            recordCounts.merge(fact.getActivityId(), 1L, Long::sum);
        }
        // Legacy estimates have no completed-volume snapshot, so no honest estimated total exists for them.
        Map<Long, List<WeeklyEstimate>> history = estimates.findForActivities(open.keySet()).stream()
                .filter(estimate -> estimate.getCompletedVolumeSnapshot() != null)
                .collect(Collectors.groupingBy(estimate -> estimate.getActivity().getId(),
                        LinkedHashMap::new, Collectors.toList()));

        List<ProblemActivityResponse> flagged = new ArrayList<>();
        for (var entry : open.entrySet()) {
            Long activityId = entry.getKey();
            List<ActivityTranslator> activityAssignments = entry.getValue();
            Activity activity = activityAssignments.get(0).getActivity();
            LocalDate assignedSince = activityAssignments.stream().map(ActivityTranslator::getAssignedDate)
                    .min(Comparator.naturalOrder()).orElse(activity.getCreatedDate());
            long daysSinceAssigned = Math.max(0, ChronoUnit.DAYS.between(assignedSince, today));
            BigDecimal completedVolume = completed.getOrDefault(activityId, BigDecimal.ZERO);
            long records = recordCounts.getOrDefault(activityId, 0L);
            List<WeeklyEstimate> points = history.getOrDefault(activityId, List.of());

            WeeklyEstimate latest = points.isEmpty() ? null : points.get(points.size() - 1);
            WeeklyEstimate previous = points.size() < 2 ? null : points.get(points.size() - 2);
            BigDecimal latestTotal = latest == null ? null : estimatedTotal(latest);
            BigDecimal previousTotal = previous == null ? null : estimatedTotal(previous);
            BigDecimal progressPercent = progressPercent(completedVolume, latestTotal);
            String unit = activity.getVolumeUnit().plural();

            List<RiskSignal> signals = new ArrayList<>();
            risingEstimateSignal(previous, previousTotal, latest, latestTotal, unit).ifPresent(signals::add);
            if (records == 0) {
                if (daysSinceAssigned >= NO_WORK_DAYS) {
                    signals.add(new RiskSignal("NO_WORK_RECORDED", Severity.HIGH,
                            "No work has been recorded " + daysSinceAssigned + " days after assignment."));
                }
            } else if (progressPercent != null && daysSinceAssigned >= LOW_PROGRESS_MIN_DAYS
                    && progressPercent.compareTo(LOW_PROGRESS_PERCENT) < 0) {
                Severity severity = progressPercent.compareTo(VERY_LOW_PROGRESS_PERCENT) < 0
                        ? Severity.HIGH : Severity.MEDIUM;
                signals.add(new RiskSignal("LOW_PROGRESS", severity,
                        "Only " + plain(progressPercent) + "% of the estimated total is complete ("
                                + plain(completedVolume) + " of " + plain(latestTotal) + " " + unit
                                + ") after " + daysSinceAssigned + " days."));
            }
            if (signals.isEmpty()) continue;

            Severity overall = signals.stream().map(RiskSignal::severity).max(Comparator.naturalOrder()).orElseThrow();
            String responsibleName = activityAssignments.stream().filter(ActivityTranslator::isResponsible)
                    .map(a -> a.getTranslator().getFullName()).findFirst().orElse(null);
            flagged.add(new ProblemActivityResponse(activityId, activity.getProject().getId(),
                    activity.getActivityNumber(), activity.getActivityName(), activity.getProject().getProjectName(),
                    activity.getStatus(), activity.getVolumeUnit(), unit, responsibleName, daysSinceAssigned,
                    completedVolume, latestTotal, previousTotal, progressPercent, overall, signals));
        }
        flagged.sort(Comparator.comparing(ProblemActivityResponse::severity).reversed()
                .thenComparing(Comparator.comparingInt((ProblemActivityResponse a) -> a.signals().size()).reversed())
                .thenComparing(ProblemActivityResponse::activityNumber));
        return new ProblemActivitiesResponse(today, open.size(), problemRules(), flagged);
    }

    private Optional<RiskSignal> risingEstimateSignal(WeeklyEstimate previous, BigDecimal previousTotal,
                                                                WeeklyEstimate latest, BigDecimal latestTotal,
                                                                String unit) {
        if (previous == null || latest == null) return Optional.empty();
        BigDecimal increase = latestTotal.subtract(previousTotal);
        BigDecimal threshold = previousTotal.multiply(RISING_ESTIMATE_RATIO).max(RISING_ESTIMATE_MINIMUM);
        if (increase.compareTo(threshold) < 0) return Optional.empty();
        boolean large = previousTotal.signum() > 0
                && increase.compareTo(previousTotal.multiply(LARGE_RISE_RATIO)) >= 0;
        String growth = previousTotal.signum() > 0
                ? " (+" + plain(increase.multiply(HUNDRED).divide(previousTotal, 1, RoundingMode.HALF_UP)) + "%)" : "";
        return Optional.of(new RiskSignal("RISING_ESTIMATE", large ? Severity.HIGH : Severity.MEDIUM,
                "Estimated total work rose from " + plain(previousTotal) + " to " + plain(latestTotal) + " " + unit
                        + " between the weeks of " + previous.getWeekStartDate() + " and "
                        + latest.getWeekStartDate() + growth + "."));
    }

    private BigDecimal estimatedTotal(WeeklyEstimate estimate) {
        return estimate.getCompletedVolumeSnapshot().add(estimate.getRemainingTextVolume());
    }

    private BigDecimal progressPercent(BigDecimal completed, BigDecimal estimatedTotal) {
        if (estimatedTotal == null || estimatedTotal.signum() <= 0) return null;
        return completed.multiply(HUNDRED).divide(estimatedTotal, 1, RoundingMode.HALF_UP).min(HUNDRED);
    }

    private ProblemRules problemRules() {
        return new ProblemRules(NO_WORK_DAYS, LOW_PROGRESS_MIN_DAYS, LOW_PROGRESS_PERCENT,
                RISING_ESTIMATE_RATIO.multiply(HUNDRED).setScale(0, RoundingMode.HALF_UP), RISING_ESTIMATE_MINIMUM);
    }

    // ------------------------------------------------------------------ US-35

    private record Key(Long translatorId, VolumeUnit unit) {}

    private static final class Stats {
        BigDecimal translated = BigDecimal.ZERO;
        BigDecimal timedOutput = BigDecimal.ZERO;
        BigDecimal timedHours = BigDecimal.ZERO;
        BigDecimal reviewedVolume = BigDecimal.ZERO;
        long decided;
        long corrections;
        long marks;
        long pagesToRedo;
        final Set<Long> reviewedActivities = new HashSet<>();
    }

    @Transactional(readOnly = true)
    public TranslatorPerformanceResponse translatorPerformance(Long managerId) {
        LocalDate today = LocalDate.now(businessClock);
        List<ActivityTranslator> managerAssignments = assignments.findForProjectManager(managerId);
        if (managerAssignments.isEmpty()) {
            return new TranslatorPerformanceResponse(today, performanceRules(), List.of());
        }

        Map<Long, VolumeUnit> unitByActivity = new HashMap<>();
        Map<Long, Long> responsibleByActivity = new HashMap<>();
        Map<Long, User> people = new HashMap<>();
        Set<Long> currentlyAssigned = new HashSet<>();
        Map<Key, Stats> stats = new LinkedHashMap<>();
        for (ActivityTranslator assignment : managerAssignments) {
            Long activityId = assignment.getActivity().getId();
            VolumeUnit unit = assignment.getActivity().getVolumeUnit();
            Long translatorId = assignment.getTranslator().getId();
            unitByActivity.put(activityId, unit);
            if (assignment.isResponsible()) responsibleByActivity.put(activityId, translatorId);
            people.put(translatorId, assignment.getTranslator());
            currentlyAssigned.add(translatorId);
            stats.computeIfAbsent(new Key(translatorId, unit), k -> new Stats());
        }
        Collection<Long> activityIds = unitByActivity.keySet();

        // Mistakes: decided checks are attributed to the activity's current responsible translator.
        var decided = reviews.findDecidedFacts(activityIds);
        Map<Long, Long> marksByReview = new HashMap<>();
        if (!decided.isEmpty()) {
            annotations.countForReviews(decided.stream().map(f -> f.getReviewId()).toList())
                    .forEach(count -> marksByReview.put(count.getReviewId(), count.getTotal()));
        }
        for (var review : decided) {
            Long translatorId = responsibleByActivity.get(review.getActivityId());
            if (translatorId == null) continue;
            Stats entry = stats.computeIfAbsent(new Key(translatorId, unitByActivity.get(review.getActivityId())),
                    k -> new Stats());
            entry.decided++;
            entry.reviewedActivities.add(review.getActivityId());
            entry.marks += marksByReview.getOrDefault(review.getReviewId(), 0L);
            if (review.getResult() == ReviewResult.CORRECTION_REQUESTED) {
                entry.corrections++;
                entry.pagesToRedo += review.getCorrectionPages() == null ? 0 : review.getCorrectionPages();
            }
        }

        // Pace: only records with known hours count, so unknown hours never make anyone look fast or slow.
        var facts = workRecords.findRecordFacts(activityIds);
        Set<Long> unknownPeople = new HashSet<>();
        for (var fact : facts) {
            if (!people.containsKey(fact.getTranslatorId())) unknownPeople.add(fact.getTranslatorId());
        }
        if (!unknownPeople.isEmpty()) {
            users.findAllById(unknownPeople).forEach(user -> people.put(user.getId(), user));
        }
        for (var fact : facts) {
            if (!people.containsKey(fact.getTranslatorId())) continue;
            Stats entry = stats.computeIfAbsent(
                    new Key(fact.getTranslatorId(), unitByActivity.get(fact.getActivityId())), k -> new Stats());
            BigDecimal translated = nz(fact.getTranslatedVolume());
            entry.translated = entry.translated.add(translated);
            if (entry.reviewedActivities.contains(fact.getActivityId())) {
                entry.reviewedVolume = entry.reviewedVolume.add(translated);
            }
            BigDecimal hours = fact.getWorkHours();
            if (hours != null && hours.signum() > 0) {
                entry.timedHours = entry.timedHours.add(hours);
                entry.timedOutput = entry.timedOutput.add(translated).add(nz(fact.getReworkPages()));
            }
        }

        Map<VolumeUnit, List<BigDecimal>> pacesByUnit = new EnumMap<>(VolumeUnit.class);
        stats.forEach((key, value) -> {
            BigDecimal pace = pace(value);
            if (pace != null) pacesByUnit.computeIfAbsent(key.unit(), u -> new ArrayList<>()).add(pace);
        });
        Map<VolumeUnit, BigDecimal> medians = new EnumMap<>(VolumeUnit.class);
        // A median of one person says nothing about the team, so at least two timed peers are required.
        pacesByUnit.forEach((unit, paces) -> { if (paces.size() >= 2) medians.put(unit, median(paces)); });

        List<TranslatorPerformanceResponseRow> rows = new ArrayList<>();
        stats.forEach((key, value) -> {
            User person = people.get(key.translatorId());
            if (person == null) return;
            rows.add(performanceRow(person, currentlyAssigned.contains(key.translatorId()), key.unit(), value,
                    medians.get(key.unit())));
        });
        rows.sort(Comparator.comparing((TranslatorPerformanceResponseRow row) -> row.severity() == null ? -1 : row.severity().ordinal())
                .reversed()
                .thenComparing(TranslatorPerformanceResponseRow::translatorName)
                .thenComparing(row -> row.volumeUnit().ordinal()));
        return new TranslatorPerformanceResponse(today, performanceRules(), rows);
    }

    private TranslatorPerformanceResponseRow performanceRow(User person, boolean assigned, VolumeUnit unit,
                                                            Stats value, BigDecimal medianPace) {
        String label = unit.plural();
        BigDecimal pace = pace(value);
        BigDecimal correctionRate = value.decided == 0 ? null
                : BigDecimal.valueOf(value.corrections).multiply(HUNDRED)
                        .divide(BigDecimal.valueOf(value.decided), 1, RoundingMode.HALF_UP);
        // Pages to redo are physical pages, so they are only comparable with volumes counted in pages.
        BigDecimal redoPercent = unit == VolumeUnit.PAGES && value.reviewedVolume.signum() > 0
                ? BigDecimal.valueOf(value.pagesToRedo).multiply(HUNDRED)
                        .divide(value.reviewedVolume, 1, RoundingMode.HALF_UP) : null;

        List<RiskSignal> flags = new ArrayList<>();
        boolean frequentCorrections = value.decided >= MINIMUM_DECISIONS_FOR_RATE && value.corrections > 0
                && correctionRate.compareTo(CORRECTION_RATE_PERCENT) >= 0;
        boolean heavyRedo = value.corrections > 0 && redoPercent != null && redoPercent.compareTo(REDO_PERCENT) >= 0;
        if (frequentCorrections || heavyRedo) {
            boolean severe = (frequentCorrections && correctionRate.compareTo(VERY_HIGH_CORRECTION_RATE_PERCENT) >= 0)
                    || (heavyRedo && redoPercent.compareTo(VERY_HIGH_REDO_PERCENT) >= 0);
            StringBuilder message = new StringBuilder("Checks required corrections in ")
                    .append(value.corrections).append(" of ").append(value.decided).append(" decided reviews");
            if (redoPercent != null && value.pagesToRedo > 0) {
                message.append(" and sent back ").append(value.pagesToRedo).append(" pages to redo (")
                        .append(plain(redoPercent)).append("% of reviewed work)");
            }
            flags.add(new RiskSignal("MANY_MISTAKES", severe ? Severity.HIGH : Severity.MEDIUM,
                    message.append(".").toString()));
        }
        if (pace != null && medianPace != null
                && pace.compareTo(medianPace.multiply(SLOW_PACE_RATIO)) < 0) {
            boolean severe = pace.compareTo(medianPace.multiply(VERY_SLOW_PACE_RATIO)) < 0;
            flags.add(new RiskSignal("SLOW_PACE", severe ? Severity.HIGH : Severity.MEDIUM,
                    "Works at " + plain(pace) + " " + label + " per hour, below "
                            + plain(SLOW_PACE_RATIO.multiply(HUNDRED)) + "% of the team median of "
                            + plain(medianPace) + " (" + plain(value.timedHours) + " timed hours)."));
        }
        Severity severity = flags.stream().map(RiskSignal::severity).max(Comparator.naturalOrder()).orElse(null);
        return new TranslatorPerformanceResponseRow(person.getId(), person.getFullName(), person.getInitials(),
                assigned, unit, label, value.translated, value.timedHours, pace, medianPace, value.decided,
                value.corrections, correctionRate, value.marks, value.pagesToRedo, redoPercent, severity, flags);
    }

    private BigDecimal pace(Stats value) {
        if (value.timedHours.compareTo(MINIMUM_TIMED_HOURS) < 0) return null;
        return value.timedOutput.divide(value.timedHours, 2, RoundingMode.HALF_UP);
    }

    private BigDecimal median(List<BigDecimal> values) {
        List<BigDecimal> sorted = values.stream().sorted().toList();
        int middle = sorted.size() / 2;
        if (sorted.size() % 2 == 1) return sorted.get(middle);
        return sorted.get(middle - 1).add(sorted.get(middle)).divide(new BigDecimal("2"), 2, RoundingMode.HALF_UP);
    }

    private PerformanceRules performanceRules() {
        return new PerformanceRules(MINIMUM_TIMED_HOURS, SLOW_PACE_RATIO.multiply(HUNDRED).setScale(0, RoundingMode.HALF_UP),
                MINIMUM_DECISIONS_FOR_RATE, CORRECTION_RATE_PERCENT, REDO_PERCENT);
    }

    // ------------------------------------------------------------------ shared

    private boolean isOpen(ActivityStatus status) {
        return status != ActivityStatus.FINISHED && status != ActivityStatus.UNDER_CHECKING
                && status != ActivityStatus.CORRECTED && status != ActivityStatus.COMPLETED;
    }

    private BigDecimal nz(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private String plain(BigDecimal value) {
        BigDecimal stripped = value.stripTrailingZeros();
        return (stripped.scale() < 0 ? stripped.setScale(0) : stripped).toPlainString();
    }
}
