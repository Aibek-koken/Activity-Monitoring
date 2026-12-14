package com.easylang.activitymonitoring.repository;

import com.easylang.activitymonitoring.model.Activity;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ActivityRepository extends JpaRepository<Activity, Long> {
    List<Activity> findByProjectIdOrderByCreatedDateDescActivityNumberAsc(Long projectId);

    long countByProjectId(Long projectId);

    long countByProjectIdAndStatus(Long projectId, com.easylang.activitymonitoring.model.ActivityStatus status);

    boolean existsByActivityNumberIgnoreCase(String activityNumber);
    Optional<Activity> findByActivityNumber(String activityNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select activity from Activity activity where activity.id = :activityId")
    Optional<Activity> findByIdForUpdate(@Param("activityId") Long activityId);

    @Query("""
            select distinct activity
            from Activity activity
            join fetch activity.project project
            join ActivityTranslator assignment on assignment.activity = activity
            where assignment.translator.id = :translatorId
              and activity.status <> com.easylang.activitymonitoring.model.ActivityStatus.DRAFT
            order by activity.createdDate desc, activity.activityNumber asc
            """)
    List<Activity> findAssignedToTranslator(@Param("translatorId") Long translatorId);

    @Query("""
            select distinct activity
            from Activity activity
            join fetch activity.project project
            join ActivityTranslator assignment on assignment.activity = activity
            where assignment.translator.id = :translatorId
              and activity.status <> com.easylang.activitymonitoring.model.ActivityStatus.DRAFT
              and (
                lower(activity.activityNumber) like :queryPattern escape '\\'
                or lower(activity.activityName) like :queryPattern escape '\\'
              )
            order by activity.createdDate desc, activity.activityNumber asc
            """)
    List<Activity> findAssignedToTranslatorMatching(
            @Param("translatorId") Long translatorId,
            @Param("queryPattern") String queryPattern
    );

    @Query("""
            select activity
            from Activity activity
            join fetch activity.project project
            join ActivityTranslator assignment on assignment.activity = activity
            where assignment.translator.id = :translatorId
              and activity.status <> com.easylang.activitymonitoring.model.ActivityStatus.DRAFT
              and activity.id = :activityId
            """)
    Optional<Activity> findAssignedToTranslatorById(
            @Param("translatorId") Long translatorId,
            @Param("activityId") Long activityId
    );
}
