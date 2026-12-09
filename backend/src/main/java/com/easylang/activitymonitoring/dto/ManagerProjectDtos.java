package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.VolumeUnit;
import java.time.LocalDate;
import java.util.List;

public final class ManagerProjectDtos {
    private ManagerProjectDtos() {}

    public record CreateProjectRequest(String name, Long responsibleChiefEditorId) {
        public CreateProjectRequest(String name) {
            this(name, null);
        }
    }
    public record UpdateProjectRequest(String name) {}
    public record AssignProjectEditorsRequest(Long responsibleChiefEditorId, List<Long> additionalChiefEditorIds) {}
    public record CreateActivityRequest(String number, String name, LocalDate startDate, LocalDate dueDate,
                                        Long responsibleTranslatorId, List<Long> assistantTranslatorIds,
                                        VolumeUnit volumeUnit) {
        public CreateActivityRequest(String number, String name, LocalDate startDate, LocalDate dueDate) {
            this(number, name, startDate, dueDate, null, List.of(), VolumeUnit.PAGES);
        }
        public CreateActivityRequest(String number, String name, LocalDate startDate, LocalDate dueDate,
                                     Long responsibleTranslatorId, List<Long> assistantTranslatorIds) {
            this(number, name, startDate, dueDate, responsibleTranslatorId, assistantTranslatorIds, VolumeUnit.PAGES);
        }
    }
    public record UpdateActivityRequest(String number, String name, LocalDate startDate, LocalDate dueDate,
                                        VolumeUnit volumeUnit) {
        public UpdateActivityRequest(String number, String name, LocalDate startDate, LocalDate dueDate) {
            this(number, name, startDate, dueDate, null);
        }
    }
    public record AssignResponsibleRequest(Long translatorId) {}
    public record AssignInitialTeamRequest(Long responsibleTranslatorId, List<Long> assistantTranslatorIds) {}
    public record AssignAssistantRequest(Long translatorId) {}
    public record TranslatorOption(Long id, String name, String initials, int activeResponsibleCount,
                                   int activeAssistantCount) {}
    public record ChiefEditorOption(Long id, String name, String initials, int responsibleProjectCount,
                                    int assignedProjectCount, long openReviewCount) {}
    public record ProjectEditor(Long id, String name) {}
    public record AssistantTranslator(Long id, String name) {}
    public record ActivityItem(Long id, String number, String name, ActivityStatus status,
                               LocalDate createdDate, LocalDate startDate, LocalDate dueDate,
                               VolumeUnit volumeUnit, String volumeUnitLabel,
                               Long responsibleTranslatorId, String responsibleTranslatorName,
                               List<AssistantTranslator> assistantTranslators) {}
    public record ProjectItem(Long id, String name, LocalDate createdDate, String status,
                              List<ActivityItem> activities, Long responsibleChiefEditorId,
                              String responsibleChiefEditorName, List<ProjectEditor> additionalChiefEditors) {}
    public record ProjectList(List<ProjectItem> projects) {}
}
