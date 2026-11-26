package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.model.ActivityStatus;
import java.time.LocalDate;
import java.util.List;

public final class ManagerProjectDtos {
    private ManagerProjectDtos() {}

    public record CreateProjectRequest(String name) {}
    public record CreateActivityRequest(String number, String name, LocalDate startDate, LocalDate dueDate) {}
    public record AssignResponsibleRequest(Long translatorId) {}
    public record TranslatorOption(Long id, String name, String initials, int activeResponsibleCount) {}
    public record ActivityItem(Long id, String number, String name, ActivityStatus status,
                               LocalDate createdDate, LocalDate startDate, LocalDate dueDate,
                               Long responsibleTranslatorId, String responsibleTranslatorName) {}
    public record ProjectItem(Long id, String name, LocalDate createdDate, String status,
                              List<ActivityItem> activities) {}
    public record ProjectList(List<ProjectItem> projects) {}
}
