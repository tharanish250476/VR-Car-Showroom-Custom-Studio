package com.showroom.model;

/**
 * A request to change one session's configuration. Requests wait in a FIFO queue and are
 * processed one at a time, so two browser tabs can never corrupt a session's undo stack.
 */
public class ChangeRequest {
    private final String sessionId;
    private final String option;          // null when replacement is used
    private final String value;
    private final CarConfiguration replacement;   // used by presets, load and reset

    private volatile CarConfiguration result;
    private volatile RuntimeException error;

    public ChangeRequest(String sessionId, String option, String value) {
        this.sessionId = sessionId;
        this.option = option;
        this.value = value;
        this.replacement = null;
    }

    public ChangeRequest(String sessionId, CarConfiguration replacement) {
        this.sessionId = sessionId;
        this.option = null;
        this.value = null;
        this.replacement = replacement;
    }

    public String getSessionId() { return sessionId; }
    public String getOption() { return option; }
    public String getValue() { return value; }
    public CarConfiguration getReplacement() { return replacement; }
    public CarConfiguration getResult() { return result; }
    public RuntimeException getError() { return error; }

    public void complete(CarConfiguration r) { this.result = r; }
    public void fail(RuntimeException e) { this.error = e; }
}
