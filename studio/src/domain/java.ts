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
 * "Target locked" becomes "TargetLockedRumble". The suffix means the result can never be
 * a Java keyword or clash with the imported Gamepad class.
 */
export function javaClassName(patternName: string): string {
  const words = patternName
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // drop accents: é becomes e
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word !== "");
  const base = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("");
  if (base === "") return "CustomRumble";
  return `${/^[0-9]/.test(base) ? "Pattern" : ""}${base}Rumble`;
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
