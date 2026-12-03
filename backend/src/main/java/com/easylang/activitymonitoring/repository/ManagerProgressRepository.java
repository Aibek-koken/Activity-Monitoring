package com.easylang.activitymonitoring.repository;

import com.easylang.activitymonitoring.model.Activity;
import com.easylang.activitymonitoring.model.WeeklyEstimate;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.Repository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ManagerProgressRepository extends Repository<Activity, Long> {
    @Query("""
            select activity from Activity activity
            join fetch activity.project project
            where project.projectManager.id = :managerId
            order by project.projectName asc, activity.activityNumber asc, activity.id asc
            """)
    List<Activity> findOwnedActivities(@Param("managerId") Long managerId);

    @Query("""
            select activity from Activity activity
            join fetch activity.project project
            where activity.id = :activityId and project.projectManager.id = :managerId
            """)
    Optional<Activity> findOwnedActivity(@Param("managerId") Long managerId,
                                         @Param("activityId") Long activityId);

    interface RecordTotals {
        BigDecimal getWorkedHours();
        BigDecimal getTranslatedVolume();
        BigDecimal getReworkVolume();
        long getRecordCount();
        long getKnownHoursRecordCount();
        long getReportingTranslatorCount();
        LocalDate getLastRecordDate();
    }

    // Do not join current assignments: replaced translators' records remain part of the activity.
    // SUM ignores NULL hours and returns NULL when there are no known values.
    @Query("""
            select sum(record.workHours) as workedHours,
                   sum(record.translatedVolume) as translatedVolume,
                   sum(record.reworkPages) as reworkVolume,
                   count(record) as recordCount,
                   count(record.workHours) as knownHoursRecordCount,
                   count(distinct record.translator.id) as reportingTranslatorCount,
                   max(record.recordDate) as lastRecordDate
            from WorkRecord record
            where record.activity.id = :activityId
              and record.activity.project.projectManager.id = :managerId
            """)
    RecordTotals summarizeRecords(@Param("managerId") Long managerId,
                                  @Param("activityId") Long activityId);

    @Query("""
            select estimate from WeeklyEstimate estimate
            where estimate.activity.id = :activityId
              and estimate.activity.project.projectManager.id = :managerId
            order by estimate.weekStartDate desc, estimate.updatedAt desc, estimate.id desc
            """)
    List<WeeklyEstimate> findLatestEstimate(@Param("managerId") Long managerId,
                                            @Param("activityId") Long activityId,
                                            Pageable limit);
}
