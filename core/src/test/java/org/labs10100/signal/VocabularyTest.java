package org.labs10100.signal;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.junit.Test;

public class VocabularyTest {

    /** The Java constants must be the shared files, which Studio is also tested against. */
    @Test
    public void matchesTheSharedFiles() {
        List<File> files = Fixtures.jsonFiles("v1/vocabulary");
        assertEquals(files.size(), Vocabulary.ALL.size());
        for (int i = 0; i < files.size(); i++) {
            assertEquals(files.get(i).getName(), PatternJson.read(files.get(i)), Vocabulary.ALL.get(i));
        }
    }

    /** Rhythm (on/off and duration of each step) must differ: strength alone is hard to feel. */
    @Test
    public void everyPatternHasItsOwnRhythm() {
        Set<String> rhythms = new HashSet<>();
        for (Pattern pattern : Vocabulary.ALL) {
            StringBuilder rhythm = new StringBuilder();
            for (Pattern.Step step : pattern.steps()) rhythm.append(step.isPause() ? '-' : '+').append(step.durationMs()).append(',');
            assertTrue(pattern.name() + " repeats another rhythm", rhythms.add(rhythm.toString()));
        }
    }

    @Test
    public void staysShortEnoughForAMatch() {
        for (Pattern pattern : Vocabulary.ALL) {
            assertTrue(pattern.toString(), pattern.totalDurationMs() <= 1500);
        }
    }

    @Test
    public void namesDoNotClashWithThePresets() {
        Set<String> names = new HashSet<>();
        for (Pattern pattern : Patterns.ALL) names.add(pattern.name());
        for (Pattern pattern : Vocabulary.ALL) assertTrue(pattern.name(), names.add(pattern.name()));
    }
}
