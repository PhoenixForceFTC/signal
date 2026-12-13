package org.labs10100.signal;

import static org.junit.Assert.assertEquals;

import org.firstinspires.ftc.teamcode.TargetLockedPattern;
import org.junit.Test;

/**
 * Studio's two ways into Core must give the same pattern: the Java class it exports for Core
 * (examples/core/TargetLockedPattern.java, which Studio's tests check is exactly its output) and
 * the JSON file it exports (spec/v1/fixtures/valid/target-locked.json).
 */
public class StudioCompatibilityTest {
    @Test
    public void exportedJavaAndJsonAreTheSamePattern() {
        Pattern fromJson = PatternJson.read(Fixtures.spec("v1/fixtures/valid/target-locked.json"));
        assertEquals(fromJson, TargetLockedPattern.PATTERN);
    }
}
