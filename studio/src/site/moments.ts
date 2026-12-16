import type { Pattern } from "../domain/pattern";
import { PRESETS } from "../domain/presets";

/**
 * The FTC moments Start offers, each with the preset that fits it. A beginner thinks in what
 * happens on the field ("the intake grabs a game piece"), not in pattern names, so Start asks
 * that way and Studio opens with the matching preset. None has been tried with drivers yet.
 */
export interface Moment {
  readonly id: string;
  /** What happens on the field, as the driver would say it. */
  readonly label: string;
  readonly pattern: Pattern;
  /** An example condition for the code preview. It stands for the team's own robot code. */
  readonly condition: string;
}

function preset(name: string): Pattern {
  const found = PRESETS.find((pattern) => pattern.name === name);
  if (!found) throw new Error(`No preset called "${name}"`);
  return found;
}

export const MOMENTS: readonly Moment[] = [
  { id: "acquired", label: "The intake grabs a game piece", pattern: preset("Object acquired"), condition: "intake.hasGamePiece()" },
  { id: "released", label: "A game piece leaves the robot", pattern: preset("Object released"), condition: "!intake.hasGamePiece()" },
  { id: "ready", label: "The shooter is up to speed", pattern: preset("Shooter ready"), condition: "shooter.atSpeed()" },
  { id: "jammed", label: "Something is stuck", pattern: preset("Mechanism jammed"), condition: "intake.isJammed()" },
  { id: "done", label: "An action finished", pattern: preset("Action completed"), condition: "lift.atTarget()" },
  { id: "failed", label: "An action failed", pattern: preset("Action failed"), condition: "lift.timedOut()" },
  { id: "look", label: "The driver should look at the robot", pattern: preset("Attention required"), condition: "robot.needsDriver()" },
  { id: "endgame", label: "Endgame has started", pattern: preset("Endgame"), condition: "runtime.seconds() > 90" },
  { id: "tap", label: "Something else: start from a tap", pattern: preset("Double tap"), condition: "gamepad1.a" },
];
