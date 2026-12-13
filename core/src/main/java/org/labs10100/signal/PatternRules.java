package org.labs10100.signal;

import java.util.ArrayList;
import java.util.List;

/**
 * The rules of the pattern specification, version 1, shared by {@link Pattern.Builder} and
 * {@link PatternJson}. The wording matches SIGNAL Studio's validator, and the shared fixtures in
 * /spec/v1/fixtures check that both give the same messages.
 */
final class PatternRules {
    static final int NAME_LENGTH = 60;
    static final int DESCRIPTION_LENGTH = 280;
    static final int STEPS = 64;
    static final int DURATION_MS = 10_000;

    private PatternRules() {}

    static List<String> check(String name, String description, List<Pattern.Step> steps) {
        List<String> problems = new ArrayList<>();
        checkName(name, problems);
        checkDescription(description, problems);
        if (steps == null || steps.isEmpty() || steps.size() > STEPS) {
            problems.add(stepCountProblem());
        } else {
            for (int i = 0; i < steps.size(); i++) {
                Pattern.Step step = steps.get(i);
                checkStep("Step " + (i + 1), step.motor1(), step.motor2(), step.durationMs(), problems);
            }
        }
        return problems;
    }

    static void checkName(String name, List<String> problems) {
        if (name == null || isBlank(name)) {
            problems.add("Name is required.");
        } else if (name.codePointCount(0, name.length()) > NAME_LENGTH) {
            problems.add("Name must be at most " + NAME_LENGTH + " characters.");
        }
    }

    static void checkDescription(String description, List<String> problems) {
        if (description == null) {
            problems.add("Description must be text (it may be empty).");
        } else if (description.codePointCount(0, description.length()) > DESCRIPTION_LENGTH) {
            problems.add("Description must be at most " + DESCRIPTION_LENGTH + " characters.");
        }
    }

    static String stepCountProblem() {
        return "Pattern must have 1 to " + STEPS + " steps.";
    }

    static void checkStep(String label, double motor1, double motor2, double durationMs, List<String> problems) {
        if (!isPower(motor1)) problems.add(label + ": motor1 must be a number from 0 to 1.");
        if (!isPower(motor2)) problems.add(label + ": motor2 must be a number from 0 to 1.");
        if (!isDuration(durationMs)) {
            problems.add(label + ": durationMs must be a whole number from 1 to " + DURATION_MS + ".");
        }
    }

    static boolean isPower(double value) {
        return value >= 0 && value <= 1; // False for NaN.
    }

    static boolean isDuration(double value) {
        return value >= 1 && value <= DURATION_MS && value == Math.rint(value);
    }

    /**
     * True when the text is empty or only white space, using JavaScript's definition of white
     * space so that Java and Studio agree. Java's own trim() misses characters such as U+00A0.
     */
    static boolean isBlank(String text) {
        for (int i = 0; i < text.length(); i++) {
            if (!isJavaScriptSpace(text.charAt(i))) return false;
        }
        return true;
    }

    /** JavaScript's white space and line terminators (ECMAScript WhiteSpace and LineTerminator). */
    private static boolean isJavaScriptSpace(char c) {
        switch (c) {
            case '\t': case '\n': case '\u000B': case '\f': case '\r': case ' ':
            case '\u00A0': // no-break space
            case '\u1680': // Ogham space mark
            case '\u2028': case '\u2029': // line and paragraph separators
            case '\u202F': case '\u205F': case '\u3000': // narrow no-break, math, ideographic space
            case '\uFEFF': // byte order mark
                return true;
            default:
                return c >= '\u2000' && c <= '\u200A'; // en quad to hair space
        }
    }
}
