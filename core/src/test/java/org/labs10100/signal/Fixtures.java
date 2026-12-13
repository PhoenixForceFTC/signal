package org.labs10100.signal;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/** Reads files from /spec, shared with SIGNAL Studio's tests. */
final class Fixtures {
    private Fixtures() {}

    static File spec(String path) {
        String root = System.getProperty("signal.spec", "../spec");
        return new File(root, path);
    }

    static String read(File file) throws IOException {
        return new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
    }

    /** The .json files in a folder, sorted by name. */
    static List<File> jsonFiles(String folder) {
        File[] files = spec(folder).listFiles((dir, name) -> name.endsWith(".json"));
        if (files == null) throw new IllegalStateException("Missing folder " + spec(folder));
        Arrays.sort(files);
        return Arrays.asList(files);
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> expected() throws Exception {
        return (Map<String, Object>) Json.parse(read(spec("v1/fixtures/expected.json")));
    }
}
