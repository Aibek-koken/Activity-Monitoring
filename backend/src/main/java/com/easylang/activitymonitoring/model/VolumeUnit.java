package com.easylang.activitymonitoring.model;

/**
 * Volume is always measured in pages in EasyLang. The enum stays as the explicit
 * column type so legacy databases can migrate safely, but only {@link #PAGES} is
 * accepted. Rework is also tracked in pages, separately from first-time translation.
 */
public enum VolumeUnit {
    PAGES("page", "pages");

    private final String singular;
    private final String plural;

    VolumeUnit(String singular, String plural) {
        this.singular = singular;
        this.plural = plural;
    }

    public String singular() {
        return singular;
    }

    public String plural() {
        return plural;
    }
}
