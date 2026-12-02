package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.dto.ChiefEditorDtos.WorkloadResponse;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.math.BigDecimal;
import java.time.Instant;
import com.easylang.activitymonitoring.model.ReviewKind;

public final class ManagerEditorDtos {
    private ManagerEditorDtos() {}

    public record ManagerProject(Long projectId, String projectName) {}

    public record ManagerProjectsResponse(List<ManagerProject> projects) {}

    public enum CapacityStatus { AVAILABLE, FULL, OVERLOADED, UNKNOWN }

    public record EditorWorkload(Long editorId, String fullName, String initials,
                                 boolean active, WorkloadResponse workload,
                                 CapacityStatus capacityStatus) {}

    public record AssignedEditor(EditorWorkload editor, boolean responsible) {}

    public record ProjectEditorsResponse(Long projectId, String projectName,
                                         List<AssignedEditor> assignedEditors,
                                         List<EditorWorkload> candidates) {}

    public record EditorWorkloadResponse(List<EditorWorkload> editors) {}

    public record AssignAdditionalEditorRequest(
            @NotNull(message = "Chief Editor is required")
            @Positive(message = "Chief Editor ID must be positive") Long editorId) {}
    public record OpenReview(Long reviewId, Long activityId, String activityNumber,
                             String activityName, int cycleNumber, ReviewKind kind,
                             Long editorId, String editorName, BigDecimal expectedCheckingHours,
                             Instant submittedAt) {}

    public record OpenReviewsResponse(List<OpenReview> reviews) {}

    public record ReassignEditorRequest(
            @NotNull @Positive Long editorId,
            @NotNull @Positive Long expectedCurrentEditorId) {}

    public record ReviewTransferResponse(Long reviewId, Long previousEditorId, Long editorId,
                                         Long managerId, Instant transferredAt) {}
}

