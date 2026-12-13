package org.labs10100.signal;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import org.junit.Test;

public class PatternJsonTest {

    /** Each valid fixture must read as exactly the values in expected.json, as in Studio. */
    @Test
    public void readsEveryValidFixtureAsExpected() throws Exception {
        Map<?, ?> expected = (Map<?, ?>) Fixtures.expected().get("valid");
        List<File> files = Fixtures.jsonFiles("v1/fixtures/valid");
        assertEquals(new TreeSet<>(expected.keySet()), names(files));
        for (File file : files) {
            Map<?, ?> want = (Map<?, ?>) expected.get(file.getName());
            Pattern pattern = PatternJson.read(file);
            assertEquals(file.getName(), want.get("name"), pattern.name());
            assertEquals(file.getName(), want.get("description"), pattern.description());
            List<?> steps = (List<?>) want.get("steps");
            assertEquals(file.getName(), steps.size(), pattern.steps().size());
            for (int i = 0; i < steps.size(); i++) {
                List<?> step = (List<?>) steps.get(i);
                Pattern.Step actual = pattern.steps().get(i);
                String label = file.getName() + " step " + (i + 1);
                assertEquals(label, (Double) step.get(0), actual.motor1(), 0);
                assertEquals(label, (Double) step.get(1), actual.motor2(), 0);
                assertEquals(label, ((Double) step.get(2)).intValue(), actual.durationMs());
            }
        }
    }

    /** Each invalid fixture must give exactly Studio's problems, in Studio's order. */
    @Test
    public void rejectsEveryInvalidFixtureWithStudiosMessages() throws Exception {
        Map<?, ?> expected = (Map<?, ?>) Fixtures.expected().get("invalid");
        List<File> files = Fixtures.jsonFiles("v1/fixtures/invalid");
        assertEquals(new TreeSet<>(expected.keySet()), names(files));
        for (File file : files) {
            try {
                PatternJson.read(file);
                fail(file.getName() + " should be rejected");
            } catch (PatternException e) {
                assertEquals(file.getName(), expected.get(file.getName()), e.problems());
                assertTrue(e.getMessage().contains(file.getName()));
            }
        }
    }

    @Test
    public void namesTheFileWhenItIsMissing() {
        try {
            PatternJson.read(new File("no/such/pattern.json"));
            fail();
        } catch (PatternException e) {
            assertEquals(Collections.singletonList("The file does not exist."), e.problems());
            assertTrue(e.getMessage().contains("pattern.json"));
        }
    }

    @Test
    public void refusesHugeFiles() throws Exception {
        File file = File.createTempFile("huge", ".json");
        file.deleteOnExit();
        Files.write(file.toPath(), new byte[PatternJson.MAX_FILE_BYTES + 1]);
        assertProblems(() -> PatternJson.read(file), "The file is too large to be a pattern.");
    }

    @Test
    public void skipsAByteOrderMark() throws Exception {
        String json = "\uFEFF" + Fixtures.read(Fixtures.spec("v1/fixtures/valid/target-locked.json"));
        Pattern pattern = PatternJson.read(new ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8)), "asset");
        assertEquals("Target locked", pattern.name());
    }

    @Test
    public void refusesWhatJavaScriptRefuses() {
        String[] notJson = {
            "", "{", "{\"a\":1,}", "[1,]", "{'a':1}", "{\"a\":01}", "{\"a\":.5}", "{\"a\":5.}", "{\"a\":+1}",
            "{\"a\":NaN}", "{\"a\":\"\t\"}", "{\"a\":\"\\x\"}", "{\"a\":tru}", "{} {}", "\u00A0{}",
        };
        for (String text : notJson) {
            assertProblems(() -> PatternJson.parse(text), "This file is not valid JSON.");
        }
    }

    @Test
    public void refusesDeepNestingAsNotJson() {
        StringBuilder deep = new StringBuilder();
        for (int i = 0; i < 100; i++) deep.append('[');
        for (int i = 0; i < 100; i++) deep.append(']');
        assertProblems(() -> PatternJson.parse(deep.toString()), "This file is not valid JSON.");
    }

    @Test
    public void readsEscapesAndSurrogatePairs() {
        Pattern pattern = PatternJson.parse("{\"version\":1,\"name\":\"\\\"Q\\\" \\u00e9 \\ud83e\\udd16\",\"description\":\"a\\nb\","
                + "\"steps\":[{\"motor1\":1,\"motor2\":0,\"durationMs\":100}]}");
        assertEquals("\"Q\" \u00e9 \uD83E\uDD16", pattern.name());
        assertEquals("a\nb", pattern.description());
    }

    @Test
    public void showsOtherVersionsAsJavaScriptWould() {
        String rest = ",\"name\":\"X\",\"description\":\"\",\"steps\":[]}";
        assertProblems(() -> PatternJson.parse("{\"version\":2.5" + rest), "Unsupported version: 2.5. Expected 1.");
        assertProblems(() -> PatternJson.parse("{\"version\":null" + rest), "Unsupported version: null. Expected 1.");
        assertProblems(() -> PatternJson.parse("{\"version\":[1]" + rest), "Unsupported version: [1]. Expected 1.");
    }

    private static TreeSet<String> names(List<File> files) {
        TreeSet<String> names = new TreeSet<>();
        for (File file : files) names.add(file.getName());
        return names;
    }

    static void assertProblems(Runnable action, String... problems) {
        try {
            action.run();
            fail("Expected a PatternException");
        } catch (PatternException e) {
            List<String> want = new ArrayList<>();
            Collections.addAll(want, problems);
            assertEquals(want, e.problems());
            assertNotNull(e.getMessage());
        }
    }
}
