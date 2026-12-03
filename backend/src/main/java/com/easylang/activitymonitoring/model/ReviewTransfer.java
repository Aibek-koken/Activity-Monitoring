package com.easylang.activitymonitoring.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "review_transfers")
public class ReviewTransfer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "review_id", nullable = false, updatable = false)
    private Long reviewId;

    @Column(name = "manager_id", nullable = false, updatable = false)
    private Long managerId;

    @Column(name = "previous_editor_id", nullable = false, updatable = false)
    private Long previousEditorId;

    @Column(name = "new_editor_id", nullable = false, updatable = false)
    private Long newEditorId;

    @Column(name = "transferred_at", nullable = false, updatable = false)
    private Instant transferredAt;

    protected ReviewTransfer() {}

    public ReviewTransfer(Long reviewId, Long managerId, Long previousEditorId, Long newEditorId,
                          Instant transferredAt) {
        this.reviewId = reviewId;
        this.managerId = managerId;
        this.previousEditorId = previousEditorId;
        this.newEditorId = newEditorId;
        this.transferredAt = transferredAt;
    }

    public Long getId() { return id; }
    public Long getReviewId() { return reviewId; }
    public Long getManagerId() { return managerId; }
    public Long getPreviousEditorId() { return previousEditorId; }
    public Long getNewEditorId() { return newEditorId; }
    public Instant getTransferredAt() { return transferredAt; }
}
