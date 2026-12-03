package com.easylang.activitymonitoring.model;

/**
 * Structured type describing what one unit of an activity's text volume means.
 * Volumes in different units are never added together or compared with each other.
 */
public enum VolumeUnit {
    PAGES("page", "pages"),
    WORDS("word", "words"),
    CHARACTERS("character", "characters"),
    LINES("line", "lines");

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
