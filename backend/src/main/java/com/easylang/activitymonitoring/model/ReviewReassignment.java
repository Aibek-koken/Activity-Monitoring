package com.easylang.activitymonitoring.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "review_reassignment_history")
public class ReviewReassignment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "review_id", nullable = false)
    private Review review;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "changed_by_manager_id", nullable = false)
    private User changedByManager;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "from_editor_id", nullable = false)
    private User fromEditor;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "to_editor_id", nullable = false)
    private User toEditor;
    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    protected ReviewReassignment() {}

    public ReviewReassignment(Review review, User manager, User fromEditor, User toEditor, Instant changedAt) {
        this.review = review;
        this.changedByManager = manager;
        this.fromEditor = fromEditor;
        this.toEditor = toEditor;
        this.changedAt = changedAt;
    }
}
