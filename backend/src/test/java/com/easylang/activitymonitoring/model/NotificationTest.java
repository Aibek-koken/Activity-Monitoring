package com.easylang.activitymonitoring.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class NotificationTest {

    @Test
    void correctionNotificationDedupeKeyIsBoundToTheReviewCycle() {
        User manager = new User("manager@example.test", "PM", "Project Manager", "unused", Role.PROJECT_MANAGER);
        User translator = new User("translator@example.test", "TR", "Translator", "unused", Role.TRANSLATOR);
        Project project = new Project("Review project", manager, LocalDate.of(2026, 11, 10));
        Activity activity = new Activity(
                "EL-NOTIFICATION", "Correction notification", project,
                ActivityStatus.CORRECTION_REQUIRED, LocalDate.of(2026, 11, 10)
        );

        Notification notification = Notification.correctionRequested(
                translator, activity, 42L, LocalDate.of(2026, 11, 10),
                "Corrections requested", Instant.parse("2026-11-10T03:00:00Z")
        );

        assertEquals(NotificationType.CORRECTION_REQUESTED, notification.getType());
        assertEquals("review:42:correction-requested", notification.getDedupeKey());
    }

    @Test
    void readingNoticeDoesNotMarkWorkViewed() {
        User manager = new User("manager2@example.test", "PM", "Project Manager", "unused", Role.PROJECT_MANAGER);
        User translator = new User("translator2@example.test", "TR", "Translator", "unused", Role.TRANSLATOR);
        Activity activity = new Activity("EL-NEW", "New work", new Project("New project", manager,
                LocalDate.of(2026, 12, 14)), ActivityStatus.ASSIGNED, LocalDate.of(2026, 12, 14));
        Notification notification = Notification.assignment(translator, activity, 17L,
                Instant.parse("2026-12-14T08:00:00Z"));
        notification.markRead(Instant.parse("2026-12-14T08:01:00Z"));
        assertNull(notification.getSeenAt());
        notification.markSeen(Instant.parse("2026-12-14T08:02:00Z"));
        assertEquals(Instant.parse("2026-12-14T08:02:00Z"), notification.getSeenAt());
        assertEquals(Instant.parse("2026-12-14T08:01:00Z"), notification.getReadAt());
    }
}
