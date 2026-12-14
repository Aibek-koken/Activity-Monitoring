package com.easylang.activitymonitoring.controller;

import com.easylang.activitymonitoring.dto.TranslatorActivityDtos.ActivityDetailResponse;
import com.easylang.activitymonitoring.dto.TranslatorActivityDtos.ActivityListResponse;
import com.easylang.activitymonitoring.dto.TranslatorActivityDtos.CreateWorkRecordRequest;
import com.easylang.activitymonitoring.dto.TranslatorActivityDtos.UpdateWorkRecordRequest;
import com.easylang.activitymonitoring.dto.TranslatorActivityDtos.SaveWeeklyEstimateRequest;
import com.easylang.activitymonitoring.security.AuthenticatedUser;
import com.easylang.activitymonitoring.service.TranslatorActivityService;
import com.easylang.activitymonitoring.service.TranslatorProgressService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import java.math.BigDecimal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/translator/activities")
public class TranslatorActivityController {

    private final TranslatorActivityService translatorActivityService;
    private final TranslatorProgressService translatorProgressService;

    public TranslatorActivityController(TranslatorActivityService translatorActivityService,
                                        TranslatorProgressService translatorProgressService) {
        this.translatorActivityService = translatorActivityService;
        this.translatorProgressService = translatorProgressService;
    }

    @GetMapping
    public ActivityListResponse listAssignedActivities(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(name = "q", required = false) String query
    ) {
        return translatorActivityService.listAssignedActivities(principal.user().getId(), query);
    }

    @GetMapping("/{activityId}")
    public ActivityDetailResponse getAssignedActivity(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId
    ) {
        return translatorActivityService.getAssignedActivity(principal.user().getId(), activityId);
    }

    @PostMapping("/{activityId}/work-records")
    public ActivityDetailResponse createWorkRecord(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId,
            @Valid @RequestBody CreateWorkRecordRequest request
    ) {
        return translatorActivityService.createWorkRecord(principal.user().getId(), activityId, request);
    }

    @PutMapping("/{activityId}/work-records/{recordId}")
    public ActivityDetailResponse updateWorkRecord(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId,
            @PathVariable Long recordId,
            @Valid @RequestBody UpdateWorkRecordRequest request
    ) {
        return translatorActivityService.updateWorkRecord(principal.user().getId(), activityId, recordId, request);
    }

    @PutMapping("/{activityId}/weekly-estimates/current")
    public ActivityDetailResponse saveCurrentEstimate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId,
            @Valid @RequestBody SaveWeeklyEstimateRequest request
    ) {
        return translatorProgressService.saveCurrentEstimate(principal.user().getId(), activityId, request);
    }

    @PostMapping("/{activityId}/finish")
    public ActivityDetailResponse finish(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId
    ) {
        return translatorProgressService.finish(principal.user().getId(), activityId);
    }

    @PostMapping(value = "/{activityId}/submit-for-checking", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ActivityDetailResponse submitForChecking(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId,
            @RequestPart("file") MultipartFile file
    ) {
        return translatorProgressService.submitForChecking(principal.user().getId(), activityId, file);
    }

    @PostMapping(value = "/{activityId}/weekly-versions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ActivityDetailResponse submitWeeklyVersion(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId,
            @RequestPart("file") MultipartFile file
    ) {
        return translatorProgressService.submitWeeklyVersion(principal.user().getId(), activityId, file);
    }

    @PostMapping(value = "/{activityId}/weekly-versions/with-estimate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ActivityDetailResponse submitWeeklyVersionWithEstimate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId,
            @RequestPart("file") MultipartFile file,
            @RequestParam("remainingPages") @DecimalMin("0.00") @Digits(integer = 12, fraction = 2)
            BigDecimal remainingPages
    ) {
        return translatorProgressService.submitWeeklyVersionWithEstimate(
                principal.user().getId(), activityId, remainingPages, file);
    }

    @PostMapping(value = "/{activityId}/resubmit-for-checking", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ActivityDetailResponse resubmitForChecking(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long activityId,
            @RequestPart("file") MultipartFile file
    ) {
        return translatorProgressService.resubmitForChecking(principal.user().getId(), activityId, file);
    }
}
