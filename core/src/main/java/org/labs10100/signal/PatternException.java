package org.labs10100.signal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Thrown when a pattern breaks the specification. Lists every problem, not only the first,
 * using the same wording as SIGNAL Studio.
 */
public class PatternException extends IllegalArgumentException {
    private final List<String> problems;

    public PatternException(List<String> problems) {
        this(null, problems);
    }

    /** @param source where the pattern came from, such as a file name, or null */
    public PatternException(String source, List<String> problems) {
        super(message(source, problems));
        this.problems = Collections.unmodifiableList(new ArrayList<>(problems));
    }

    /** Each problem as one sentence. */
    public List<String> problems() {
        return problems;
    }

    private static String message(String source, List<String> problems) {
        StringBuilder text = new StringBuilder(source == null ? "Invalid SIGNAL pattern." : "Invalid SIGNAL pattern in " + source + ".");
        for (String problem : problems) text.append(' ').append(problem);
        return text.toString();
    }
}
