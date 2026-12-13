package org.labs10100.signal;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;
import static org.labs10100.signal.PatternJsonTest.assertProblems;

import java.io.File;
import java.util.List;

import org.junit.Test;

public class PatternTest {

    @Test
    public void buildsAValidPattern() {
        Pattern pattern = Pattern.builder("Locked").description("Two pulses.").pulse(1, 120).pause(80).step(0.5, 1, 120).build();
        assertEquals(1, pattern.version());
        assertEquals("Locked", pattern.name());
        assertEquals(320, pattern.totalDurationMs());
        assertEquals(3, pattern.steps().size());
        assertTrue(pattern.steps().get(1).isPause());
        assertFalse(pattern.steps().get(2).isPause());
        assertEquals(0.5, pattern.steps().get(2).motor1(), 0);
    }

    @Test
    public void reportsEveryProblemInStudiosWords() {
        assertProblems(() -> Pattern.builder(" ").description(null).step(-0.1, 1.5, 0).step(Double.NaN, 0, 10_001).build(),
                "Name is required.",
                "Description must be text (it may be empty).",
                "Step 1: motor1 must be a number from 0 to 1.",
                "Step 1: motor2 must be a number from 0 to 1.",
                "Step 1: durationMs must be a whole number from 1 to 10000.",
                "Step 2: motor1 must be a number from 0 to 1.",
                "Step 2: durationMs must be a whole number from 1 to 10000.");
    }

    @Test
    public void needsOneTo64Steps() {
        assertProblems(() -> Pattern.builder("Empty").build(), "Pattern must have 1 to 64 steps.");
        Pattern.Builder builder = Pattern.builder("Long");
        for (int i = 0; i < 65; i++) builder.pulse(1, 10);
        assertProblems(builder::build, "Pattern must have 1 to 64 steps.");
    }

    @Test
    public void countsCharactersAsCodePoints() {
        StringBuilder robots = new StringBuilder();
        for (int i = 0; i < 60; i++) robots.append("\uD83E\uDD16"); // 60 characters, 120 Java chars.
        assertEquals(robots.toString(), Pattern.builder(robots.toString()).pulse(1, 10).build().name());
        assertProblems(() -> Pattern.builder(robots + "x").pulse(1, 10).build(), "Name must be at most 60 characters.");
    }

    @Test
    public void stepsCannotBeChanged() {
        List<Pattern.Step> steps = Patterns.SHORT_TAP.steps();
        try {
            steps.clear();
        } catch (UnsupportedOperationException expected) {
            assertEquals(1, Patterns.SHORT_TAP.steps().size());
            return;
        }
        throw new AssertionError("The list should be unmodifiable");
    }

    @Test
    public void equalPatternsAreEqual() {
        Pattern a = Pattern.builder("A").pulse(1, 100).build();
        assertEquals(a, Pattern.builder("A").pulse(1, 100).build());
        assertEquals(a.hashCode(), Pattern.builder("A").pulse(1, 100).build().hashCode());
        assertNotEquals(a, Pattern.builder("A").pulse(0.9, 100).build());
    }

    /** The built-in patterns must be Studio's presets, step for step and in order. */
    @Test
    public void presetsMatchStudio() {
        List<File> files = Fixtures.jsonFiles("v1/presets");
        assertEquals(files.size(), Patterns.ALL.size());
        for (int i = 0; i < files.size(); i++) {
            assertEquals(files.get(i).getName(), PatternJson.read(files.get(i)), Patterns.ALL.get(i));
        }
    }
}
