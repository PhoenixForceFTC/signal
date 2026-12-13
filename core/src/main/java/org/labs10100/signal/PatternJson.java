package org.labs10100.signal;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * Reads SIGNAL pattern JSON files, as SIGNAL Studio exports them.
 *
 * <p>Everything is checked against the specification. Unknown fields, versions other than 1,
 * powers outside 0 to 1, durations that are not whole numbers from 1 to 10000, and too many
 * steps are all refused with a {@link PatternException} that lists every problem.
 *
 * <p>Load patterns while the OpMode initializes, never in the loop.
 */
public final class PatternJson {
    /** Larger files are refused before reading. A pattern at every limit is about 6 KB. */
    public static final int MAX_FILE_BYTES = 1_000_000;

    private static final List<String> PATTERN_FIELDS = Arrays.asList("version", "name", "description", "steps");
    private static final List<String> STEP_FIELDS = Arrays.asList("motor1", "motor2", "durationMs");

    private PatternJson() {}

    /** @throws PatternException if the text is not a valid pattern */
    public static Pattern parse(String json) {
        return parse(json, null);
    }

    /**
     * Reads a pattern file, for example one copied to the Robot Controller.
     *
     * @throws PatternException if the file is missing, unreadable or not a valid pattern. The
     *     message names the file.
     */
    public static Pattern read(File file) {
        String source = file.getPath();
        if (!file.isFile()) throw new PatternException(source, list("The file does not exist."));
        if (file.length() > MAX_FILE_BYTES) throw new PatternException(source, list("The file is too large to be a pattern."));
        try (InputStream in = new FileInputStream(file)) {
            return read(in, source);
        } catch (IOException e) {
            throw new PatternException(source, list("The file could not be read: " + e.getMessage()));
        }
    }

    /**
     * Reads a pattern from a stream as UTF-8, for example an Android asset. Does not close it.
     *
     * @param source a name for error messages, such as the file name
     */
    public static Pattern read(InputStream in, String source) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buffer = new byte[4096];
        for (int n; (n = in.read(buffer)) != -1; ) {
            bytes.write(buffer, 0, n);
            if (bytes.size() > MAX_FILE_BYTES) throw new PatternException(source, list("The file is too large to be a pattern."));
        }
        String text = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
        if (text.startsWith("\uFEFF")) text = text.substring(1); // Some editors add a byte order mark.
        return parse(text, source);
    }

    private static Pattern parse(String json, String source) {
        Object data;
        try {
            data = Json.parse(json == null ? "" : json);
        } catch (Json.SyntaxException e) {
            PatternException problem = new PatternException(source, list("This file is not valid JSON."));
            problem.initCause(e); // The cause says where.
            throw problem;
        }
        return validate(data, source);
    }

    /** The same checks, in the same order and words, as validatePattern in Studio's pattern.ts. */
    private static Pattern validate(Object input, String source) {
        if (!(input instanceof Map)) throw new PatternException(source, list("Pattern must be a JSON object."));
        Map<?, ?> object = (Map<?, ?>) input;

        // A different version may have different fields, so other errors would only mislead.
        Object version = object.get("version");
        if (!(version instanceof Double) || (Double) version != 1) {
            String shown = object.containsKey("version") ? Json.stringify(version) : "undefined";
            throw new PatternException(source, list("Unsupported version: " + shown + ". Expected 1."));
        }

        List<String> problems = unknownFields(object, PATTERN_FIELDS, "Pattern");
        Object name = object.get("name");
        Object description = object.get("description");
        PatternRules.checkName(name instanceof String ? (String) name : null, problems);
        PatternRules.checkDescription(description instanceof String ? (String) description : null, problems);

        List<Pattern.Step> steps = new ArrayList<>();
        Object stepList = object.get("steps");
        if (!(stepList instanceof List) || ((List<?>) stepList).isEmpty() || ((List<?>) stepList).size() > PatternRules.STEPS) {
            problems.add(PatternRules.stepCountProblem());
        } else {
            List<?> items = (List<?>) stepList;
            for (int i = 0; i < items.size(); i++) {
                Pattern.Step step = step(items.get(i), "Step " + (i + 1), problems);
                if (step != null) steps.add(step);
            }
        }

        if (!problems.isEmpty()) throw new PatternException(source, problems);
        return Pattern.create((String) name, (String) description, steps);
    }

    /** Returns the step, or null after adding its problems. */
    private static Pattern.Step step(Object input, String label, List<String> problems) {
        if (!(input instanceof Map)) {
            problems.add(label + " must be an object.");
            return null;
        }
        Map<?, ?> object = (Map<?, ?>) input;
        int before = problems.size();
        problems.addAll(unknownFields(object, STEP_FIELDS, label));
        double motor1 = number(object.get("motor1"));
        double motor2 = number(object.get("motor2"));
        double durationMs = number(object.get("durationMs"));
        PatternRules.checkStep(label, motor1, motor2, durationMs, problems);
        return problems.size() == before ? new Pattern.Step(motor1, motor2, (int) durationMs) : null;
    }

    /** Anything that is not a number becomes NaN, which every rule refuses. */
    private static double number(Object value) {
        return value instanceof Double ? (Double) value : Double.NaN;
    }

    private static List<String> unknownFields(Map<?, ?> object, List<String> allowed, String label) {
        List<String> problems = new ArrayList<>();
        for (Object key : object.keySet()) {
            if (!allowed.contains(key)) problems.add(label + " has an unknown field: \"" + key + "\".");
        }
        return problems;
    }

    private static List<String> list(String problem) {
        List<String> problems = new ArrayList<>();
        problems.add(problem);
        return problems;
    }
}
