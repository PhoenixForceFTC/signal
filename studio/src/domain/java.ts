import type { Pattern } from "./pattern";

/**
 * Generates one complete Java class for a valid pattern. The same pattern always gives the same text.
 *
 * Uses only Gamepad.RumbleEffect.Builder: addStep(double, double, int) and build().
 * One static effect is safe to share: the SDK copies it on every runRumbleEffect() call.
 */
export function toJava(pattern: Pattern): string {
  const className = javaClassName(pattern.name);
  const description = javaComment(pattern.description);
  return [
    "package org.firstinspires.ftc.teamcode;",
    "",
    "import com.qualcomm.robotcore.hardware.Gamepad;",
    "",
    "/**",
    ` * ${javaComment(pattern.name)}`,
    ...(description ? [" *", ` * ${description}`] : []),
    " *",
    " * Made with SIGNAL Studio.",
    " * Call once per event, not every loop:",
    ` *   gamepad1.runRumbleEffect(${className}.EFFECT);`,
    " */",
    `public final class ${className} {`,
    "    public static final Gamepad.RumbleEffect EFFECT =",
    "            new Gamepad.RumbleEffect.Builder()",
    ...pattern.steps.map(
      (step) =>
        `                    .addStep(${javaDouble(step.motor1)}, ${javaDouble(step.motor2)}, ${step.durationMs})`,
    ),
    "                    .build();",
    "",
    `    private ${className}() {}`,
    "}",
    "",
  ].join("\n");
}

/**
 * Generates a Java class for SIGNAL Core: the pattern as an org.labs10100.signal.Pattern, to pass
 * to signal.register(). Core checks it again when the class loads.
 * Only Pattern.builder(String), description(String), step(double, double, int) and build() are used.
 */
export function toCoreJava(pattern: Pattern): string {
  const className = javaClassName(pattern.name, "Pattern");
  const description = javaComment(pattern.description);
  return [
    "package org.firstinspires.ftc.teamcode;",
    "",
    "import org.labs10100.signal.Pattern;",
    "",
    "/**",
    ` * ${javaComment(pattern.name)}`,
    ...(description ? [" *", ` * ${description}`] : []),
    " *",
    " * Made with SIGNAL Studio, for SIGNAL Core.",
    " * Register it once, in init:",
    ` *   ${coreRegisterLine(pattern)}`,
    " */",
    `public final class ${className} {`,
    "    public static final Pattern PATTERN =",
    `            Pattern.builder(${javaString(pattern.name)})`,
    ...(pattern.description === "" ? [] : [`                    .description(${javaString(pattern.description)})`]),
    ...pattern.steps.map(
      (step) => `                    .step(${javaDouble(step.motor1)}, ${javaDouble(step.motor2)}, ${step.durationMs})`,
    ),
    "                    .build();",
    "",
    `    private ${className}() {}`,
    "}",
    "",
  ].join("\n");
}

/** The line that registers an exported Core pattern under a readable event name. */
export function coreRegisterLine(pattern: Pattern): string {
  return `signal.register("${javaEventName(pattern.name)}", ${javaClassName(pattern.name, "Pattern")}.PATTERN);`;
}

/** The matching line for the robot loop. */
export function coreWhenLine(pattern: Pattern): string {
  return `signal.when("${javaEventName(pattern.name)}", condition);`;
}

/**
 * "Target locked" becomes "TargetLockedRumble", or "TargetLockedPattern" for SIGNAL Core.
 * The suffix means the result can never be a Java keyword or clash with an imported class.
 */
export function javaClassName(patternName: string, suffix: "Rumble" | "Pattern" = "Rumble"): string {
  const base = javaWords(patternName)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  if (base === "") return `Custom${suffix}`;
  // "Untitled pattern" already ends in the suffix: UntitledPattern, not UntitledPatternPattern.
  const stem = base.endsWith(suffix) && base !== suffix ? base.slice(0, -suffix.length) : base;
  return `${/^[0-9]/.test(stem) ? "Pattern" : ""}${stem}${suffix}`;
}

/** "Target locked" becomes "targetLocked": a short, readable name for signal.register(). */
export function javaEventName(patternName: string): string {
  const words = javaWords(patternName);
  if (words.length === 0) return "event";
  return words.map((word, i) => (i === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1))).join("");
}

function javaWords(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // drop accents: é becomes e
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word !== "");
}

/**
 * A Java string literal that compiles whatever the file's encoding: non-ASCII becomes \uXXXX.
 * Control characters use octal escapes, because a \u000a escape would end the line before javac reads the string.
 */
function javaString(text: string): string {
  let out = "";
  for (const unit of Array.from({ length: text.length }, (_, i) => text.charCodeAt(i))) {
    const char = String.fromCharCode(unit);
    if (char === '"' || char === "\\") out += `\\${char}`;
    else if (unit < 0x20) out += `\\${unit.toString(8).padStart(3, "0")}`;
    else if (unit > 0x7e) out += `\\u${unit.toString(16).padStart(4, "0")}`;
    else out += char;
  }
  return `"${out}"`;
}

/** JavaScript prints the shortest text that reads back as the same double, which Java also accepts. */
function javaDouble(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

/**
 * Makes any text safe on one line of a Javadoc comment.
 * Backslashes matter: Java reads \uXXXX even inside comments, so a stray "\u" would not compile.
 * Non-ASCII is escaped so the file compiles whatever encoding the team's computer uses.
 */
function javaComment(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[^ -~]|[\\&<>@{}]/gu, (character) => `&#${character.codePointAt(0)};`)
    .replaceAll("*/", "*&#47;");
}
