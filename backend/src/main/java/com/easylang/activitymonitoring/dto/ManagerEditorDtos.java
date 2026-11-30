package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.dto.ChiefEditorDtos.WorkloadResponse;
import java.util.List;

public final class ManagerEditorDtos {
    private ManagerEditorDtos() {}

    public enum CapacityStatus { AVAILABLE, FULL, OVERLOADED, UNKNOWN }

    public record EditorWorkload(Long editorId, String fullName, String initials,
                                 boolean active, WorkloadResponse workload,
                                 CapacityStatus capacityStatus) {}

    public record AssignedEditor(EditorWorkload editor, boolean responsible) {}

    public record ProjectEditorsResponse(Long projectId, String projectName,
                                         List<AssignedEditor> assignedEditors,
                                         List<EditorWorkload> candidates) {}

    public record EditorWorkloadResponse(List<EditorWorkload> editors) {}
}
