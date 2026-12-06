package com.easylang.activitymonitoring.dto;

import com.easylang.activitymonitoring.model.ActivityStatus;
import com.easylang.activitymonitoring.model.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public final class ProjectManagerDtos {
    private ProjectManagerDtos() {}

    public record DashboardResponse(List<TranslatorResponse> translators, List<ActivityAssignmentResponse> assignments) {}
    public record TranslatorResponse(Long id, String name, String initials, boolean available, int openActivities,
                                     int activeResponsibleCount) {}
    public record ActivityAssignmentResponse(Long activityId, Long projectId, String activityNumber, String activityName,
            String projectName, ActivityStatus status, List<AssignedTranslatorResponse> translators) {}
    public record AssignedTranslatorResponse(Long translatorId, String translatorName,
            boolean responsible, LocalDate assignedDate) {}
    public record ReplaceTranslatorRequest(Long translatorId) {}

    public record CreateUserRequest(
            @NotBlank(message = "Full name is required")
            @Size(max = 160, message = "Full name must be at most 160 characters")
            String fullName,
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 160, message = "Email must be at most 160 characters")
            String email,
            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 72, message = "Password must be between 8 and 72 characters")
            String password,
            @NotNull(message = "Role is required")
            Role role
    ) {}

    public record CreateUserResponse(Long id, String fullName, String email, String initials, Role role) {}

    public record ManagedUserResponse(Long id, String fullName, String email, String initials, Role role,
                                      boolean active, int assignmentCount, int responsibleCount) {}

    public record ManagedUsersResponse(List<ManagedUserResponse> users) {}

    public record UpdateUserRequest(
            @NotBlank(message = "Full name is required")
            @Size(max = 160, message = "Full name must be at most 160 characters")
            String fullName,
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 160, message = "Email must be at most 160 characters")
            String email,
            @Size(min = 8, max = 72, message = "Password must be between 8 and 72 characters")
            String password,
            Boolean active
    ) {}
}
