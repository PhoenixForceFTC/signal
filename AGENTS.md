# SIGNAL — Agent Instructions

## Project identity

SIGNAL (LAB–001) is an open-source human-robot interaction toolkit developed by 10100 Labs, an engineering initiative of FTC Team 10100, Phoenix Force.

**Tagline:** Feel what your robot knows.

Our mission is to make meaningful robot-to-human feedback accessible to every FTC team, regardless of technical experience.

## Core principles

- Simplicity over complexity.
- Functionality over novelty.
- Maintainability over cleverness.
- Accessibility over technical exclusivity.
- Evidence over assumptions.
- Human experience over feature count.

## Architecture

SIGNAL consists of two primary products:

- **SIGNAL Studio:** A browser-based visual haptic pattern designer built with React, TypeScript, and Vite.
- **SIGNAL Core:** A lightweight Java runtime built for the FTC SDK.

Repository structure:

- `/studio` — Web application
- `/core` — Java runtime
- `/spec` — Shared, versioned pattern specification
- `/examples` — Integration examples
- `/docs` — Technical documentation

The shared specification is the contract between Studio and Core. Do not introduce breaking changes without documenting them and coordinating both implementations.

## Engineering standards

- Write code that student programmers can understand and maintain.
- Avoid premature abstractions and unnecessary dependencies.
- Use strict TypeScript.
- Keep domain logic independent of UI components.
- Prefer deterministic, testable functions.
- Avoid blocking operations in FTC robot control loops.
- Validate imported patterns and external inputs.
- Handle unsupported hardware gracefully.
- Verify FTC SDK compatibility against official documentation or source code.
- Never invent SDK methods or undocumented hardware capabilities.
- Do not introduce backend infrastructure unless explicitly justified.

## Design philosophy

SIGNAL Studio should feel like a professional engineering instrument that anyone can use.

A first-time user should be able to design and export a meaningful haptic pattern within 30 seconds.

Visual direction:

- Swiss-inspired typography and layouts.
- Industrial, functional aesthetic.
- Strong visual hierarchy.
- Precise spacing and alignment.
- Restrained use of color.
- Clear, purposeful data visualization.
- Responsive and accessible interfaces.
- Motion only when it communicates useful information.

Avoid:

- Generic AI dashboard aesthetics.
- Excessive cards and rounded containers.
- Decorative gradients and glowing effects.
- Unnecessary icons.
- Complicated synthesizer-style interfaces.
- Features that compromise usability for visual appeal.

Progressive disclosure is preferred: simple controls by default, advanced controls when needed.

## Hardware constraints

- FTC SDK compatibility is a primary requirement.
- Haptic patterns must respect supported motor intensity and duration ranges.
- Browser playback is an optional enhancement, not a core dependency.
- Never assume browser and FTC controller playback are identical.
- Clearly distinguish simulated, software-tested, and physically verified behavior.
- Competition reliability takes priority over experimental functionality.

## Collaboration rules

- Inspect existing code before modifying it.
- Preserve existing working functionality.
- Never rewrite substantial portions of the codebase without explicit approval.
- Never delete another contributor's implementation without justification and approval.
- Do not modify unrelated files.
- Do not silently change architectural decisions.
- Document meaningful technical trade-offs.
- Never commit secrets or private team information.
- Do not commit, push, merge, or publish changes without authorization.
- Keep SIGNAL independent of competition robot codebases.

## Testing and verification

Before declaring a task complete:

1. Run relevant automated tests.
2. Run type checking and linting.
3. Verify that the application builds.
4. Check relevant edge cases.
5. Update documentation when behavior changes.
6. Report remaining limitations and unverified functionality.

Never claim a physical hardware test has passed unless it was actually performed.

## Open-source standards

SIGNAL is intended to be distributed under the MIT License, subject to team approval.

Write documentation for teams unfamiliar with our internal systems. Avoid dependencies on Phoenix Force-specific hardware, naming conventions, or robot architecture.

Preserve appropriate copyright notices and attribution.

## Working with AI

AI is an engineering assistant, not the owner of the codebase.

- Explain non-obvious implementation decisions.
- Do not hide errors through superficial fixes.
- Do not prioritize passing tests by weakening them.
- Prefer incremental, reviewable changes.
- Identify uncertainties instead of guessing.
- Challenge requirements that introduce unnecessary complexity.
- Leave the codebase in a better, understandable state.

All contributions should be understandable, reviewable, and maintainable by human team members.