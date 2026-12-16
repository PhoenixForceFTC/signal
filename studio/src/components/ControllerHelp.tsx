import { useId } from "react";

/**
 * How to connect a controller, for anyone stuck: first to this computer, to feel a preview,
 * then on the robot, which is how SIGNAL actually reaches it. Shown on Start and in Studio's
 * Hardware support dialog. Keep it in step with docs/hardware.md and preview/support.ts.
 *
 * The browser steps follow how the Gamepad API behaves: only Chromium browsers can rumble a
 * controller, and a browser lists a controller only after one of its buttons is pressed.
 * The robot steps describe the FTC SDK's own path (gamepad.runRumbleEffect, sent from the
 * Robot Controller to the Driver Station). SIGNAL adds no connection of its own.
 */
/** `level` keeps the outline in order: 2 on Start, under its h1; 3 in Studio's dialog, under its h2. */
export function ControllerHelp({ level }: { level: 2 | 3 }) {
  const id = useId();
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="controller-help">
      <section className="controller-help-part" aria-labelledby={`${id}-preview`}>
        <Heading id={`${id}-preview`} className="legend legend-ink">
          To feel a preview on this computer
        </Heading>
        <ol>
          <li>Open SIGNAL in Chrome or Edge. Safari and Firefox cannot rumble a controller.</li>
          <li>
            Plug the controller in with a USB cable, or pair it over Bluetooth in your computer's settings. DualShock 4,
            DualSense and Xbox controllers have rumble motors; the Logitech F310 does not.
          </li>
          <li>Press any button on the controller. Browsers keep a controller hidden until you do.</li>
          <li>Keep this window in front and press Play. The output next to Play changes to Controller.</li>
        </ol>
      </section>
      <section className="controller-help-part" aria-labelledby={`${id}-robot`}>
        <Heading id={`${id}-robot`} className="legend legend-ink">
          On the robot
        </Heading>
        <ol>
          <li>SIGNAL never connects to your robot. It gives you a Java file.</li>
          <li>Save that file in TeamCode, then build and install your code as you normally do.</li>
          <li>
            Plug the controller into the Driver Station as usual and press Start + A to make it gamepad 1, or Start + B
            for gamepad 2. On a PlayStation controller that is Options + Cross, or Options + Circle.
          </li>
          <li>
            When your OpMode plays the pattern, the Robot Controller sends it to the Driver Station, and the Driver
            Station rumbles the controller. No extra pairing or wiring.
          </li>
        </ol>
      </section>
    </div>
  );
}
