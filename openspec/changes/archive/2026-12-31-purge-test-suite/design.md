## Context

The change touches more than 15 files because it deletes tests across both suites. Each
edit is a deletion, and one criterion decides all of them, so splitting it would only
split the evidence.

## Decisions

### D1. What goes, and how a delete is checked

A test goes when no plausible change to our code fails only that test. Small agents
proposed the candidates in three passes. A test that caught a real mistake in a pull
request or a local run in the last 30 days is exempt.

A verdict from reading is not enough, so the deletes face mutants of the lines they run:
a sample of up to three per line in the API and one per line in the web. The mutants a
deleted test kills run again against the tests that stay. If one survives, the deleted
test comes back, unless the types already reject that mutant. A deleted test that kills no
mutant was checked only by reading.

Tests whose value a mutant can't show stay too: contrast ratios, keyboard use, dates that
depend on the time zone, and the ones that came with a security fix.

Trimming rows and assertions inside tests that stay was tried and mostly dropped: it saved
milliseconds and took out real edges, such as the exact limits of the loss share. Only
assertions about removed features were trimmed.

### D2. Transitions of 0 ms, not disabled

`react-transition-group` has a switch, `config.disabled`, but it skips `onEnter`. MUI then
never calls `onTransitionExited` and leaves the page `aria-hidden` after a dialog closes,
which production never does. Overriding `Transition.prototype.getTimeouts` keeps the whole
cycle and only takes out the wait.

### D3. The environment goes by file extension

Creating a jsdom per file is about a fifth of the suite's time, and most `*.test.ts` files
never touch it. The extension is the default because it needs no list to maintain. A file
that needs a DOM says so in its first line and fails clearly without it.

`isolate: false` was faster but broke 140 tests through mocks shared between files, and
`pool: "vmThreads"` was slower.

### D4. Two web jobs and one required check

The rulesets match "Tests, type-check, lint, build" by name, so that name moves to a job
that reports the other two. It runs with `always()` and fails unless both succeeded: a job
skipped because one it needs failed counts as passed.

## Risks

- A deleted test may have caught a mistake that no mutant imitates. The pull request lists
  every deleted test, and each one can be restored on its own.
- The override in D2 uses a method that the library doesn't document. It is pinned to an
  exact version, and a change there shows up as slow tests, not wrong ones.
