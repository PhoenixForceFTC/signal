# Contributing to SIGNAL

SIGNAL is built by FTC Team 10100, Phoenix Force, for every FTC team. Help from any team is welcome, whether that is a report, a fix or an idea.

## Tell us what you find

- **Tried SIGNAL on a real controller or robot?** Open a [hardware report](https://github.com/PhoenixForceFTC/signal/issues/new?template=hardware-report.yml). Nothing has been felt on real hardware by its authors yet, so every report helps, including "it did nothing".
- **Something broken?** Open a [bug report](https://github.com/PhoenixForceFTC/signal/issues/new?template=bug-report.yml).
- **An idea for a bigger change?** Open an issue first, so it can be talked through before you build it.

Use team numbers, not students' names, in issues, data and screenshots.

## Make a change

1. Fork the repository and branch from `main`.
2. Keep the change small and focused, in code a student programmer can read. [AGENTS.md](AGENTS.md) has the full engineering and design standards.
3. Run the checks. In `studio/`:

   ```bash
   npm test
   ```

   ```bash
   npm run lint
   ```

   ```bash
   npm run build
   ```

   For SIGNAL Core, in `core/` (JDK 17 or newer, and an Android SDK to compile against the FTC SDK):

   ```bash
   ./gradlew check
   ```

4. Open a pull request into `main`. GitHub Actions runs the same checks.

## Ground rules

- **Say how far each claim was checked:** not tested, simulated, software-tested or physically verified. Mark nothing physically verified unless a person felt it on real hardware and recorded it.
- **Studio and Core share `spec/`.** A change to the pattern format updates both, and the shared fixtures, in the same pull request.
- **Ask before adding a dependency or any server.** SIGNAL runs with no backend and no accounts on purpose.
- **Contributions are MIT licensed**, like the rest of SIGNAL.

## Releasing (maintainers)

1. Move the version's notes in [CHANGELOG.md](CHANGELOG.md) from "not released yet" to the release date, and bump versions in `studio/package.json` and `core/build.gradle` if they changed.
2. Merge into `main`. The Pages workflow deploys the site.
3. Tag and push: `git tag v0.2.0`, then `git push origin v0.2.0`. The Release workflow drafts a GitHub release with SIGNAL Core attached as a zip.
4. Paste the notes from CHANGELOG.md into the draft, check the zip, and publish.
