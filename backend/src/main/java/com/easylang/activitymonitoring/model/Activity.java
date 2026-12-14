package com.easylang.activitymonitoring.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "activities")
public class Activity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "activity_number", nullable = false, unique = true, length = 40)
    private String activityNumber;

    @Column(name = "activity_name", nullable = false, length = 220)
    private String activityName;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ActivityStatus status;

    @Column(name = "created_date", nullable = false)
    private LocalDate createdDate;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "volume_unit", nullable = false, length = 16)
    private VolumeUnit volumeUnit = VolumeUnit.PAGES;

    protected Activity() {
    }

    public Activity(
            String activityNumber,
            String activityName,
            Project project,
            ActivityStatus status,
            LocalDate createdDate
    ) {
        this.activityNumber = activityNumber;
        this.activityName = activityName;
        this.project = project;
        this.status = status;
        this.createdDate = createdDate;
    }

    public Long getId() {
        return id;
    }

    public String getActivityNumber() {
        return activityNumber;
    }

    public String getActivityName() {
        return activityName;
    }

    public Project getProject() {
        return project;
    }

    public ActivityStatus getStatus() {
        return status;
    }

    public void markInProgress() {
        if (status == ActivityStatus.ASSIGNED) {
            status = ActivityStatus.IN_PROGRESS;
        }
    }

    public void finish() {
        if (status != ActivityStatus.ASSIGNED && status != ActivityStatus.IN_PROGRESS) {
            throw new IllegalStateException("Only an assigned or in-progress activity can be finished");
        }
        status = ActivityStatus.FINISHED;
    }

    public void submitForChecking() {
        if (status != ActivityStatus.FINISHED) {
            throw new IllegalStateException("Only a finished activity can be submitted for checking");
        }
        status = ActivityStatus.UNDER_CHECKING;
    }

    public void requestCorrection() {
        if (status != ActivityStatus.UNDER_CHECKING) {
            throw new IllegalStateException("Only an activity under checking can require correction");
        }
        status = ActivityStatus.CORRECTION_REQUIRED;
    }

    public void resubmitForChecking() {
        if (status != ActivityStatus.CORRECTION_REQUIRED) {
            throw new IllegalStateException("Only an activity requiring correction can be resubmitted");
        }
        status = ActivityStatus.UNDER_CHECKING;
    }

    public void completeReview() {
        if (status != ActivityStatus.UNDER_CHECKING) {
            throw new IllegalStateException("Only an activity under checking can be completed");
        }
        status = ActivityStatus.COMPLETED;
    }

    public LocalDate getCreatedDate() {
        return createdDate;
    }

    public LocalDate getStartDate() { return startDate; }

    public LocalDate getDueDate() { return dueDate; }

    public VolumeUnit getVolumeUnit() { return volumeUnit; }

    public void useVolumeUnit(VolumeUnit volumeUnit) {
        if (volumeUnit == null) throw new IllegalArgumentException("Volume unit is required");
        this.volumeUnit = volumeUnit;
    }

    public void setPlannedDates(LocalDate startDate, LocalDate dueDate) {
        this.startDate = startDate;
        this.dueDate = dueDate;
    }

    public void updateDetails(String activityNumber, String activityName, LocalDate startDate, LocalDate dueDate) {
        this.activityNumber = activityNumber;
        this.activityName = activityName;
        setPlannedDates(startDate, dueDate);
    }

    public void assignResponsible() {
        if (status != ActivityStatus.DRAFT) {
            throw new IllegalStateException("Only a draft activity can receive its first responsible translator");
        }
        status = ActivityStatus.ASSIGNED;
    }

    public boolean hasPlannedDates() { return startDate != null && dueDate != null; }
}
