# Workout execution

Routine plans optionally include targets per exercise: working set count (1–20), minimum/maximum repetitions (1–100), and dumbbell weight input mode. Existing plans and active workouts without targets continue to work with editable defaults of three working sets and 8–12 repetitions. This is a starting template, not a personalized prescription.

Targets are copied into the workout snapshot on start. Editing a session goal does not modify the saved routine. Recorded sets retain their canonical external load. Dumbbell entry can display one of two equal dumbbells; it converts to/from total pair load without rewriting stored sets. Single-dumbbell exercises use total load. Other equipment cannot use per-dumbbell entry.

The comparison table selects working sets from the single most recent completed workout containing the exercise. Warmups are excluded from the goal and comparison. Copying a previous or current result fills the editable form; it does not log a set until the user saves. Repetitions stay in the form after saving for rapid subsequent entry. Extra sets are allowed after reaching the target.

Exercise chips and overall progress show planned completion. Next exercise skips completed goals and wraps to unfinished exercises. Replacing an exercise changes its slot only in the active session, copies its set/repetition goal, and resets weight convention to total. Existing recorded sets remain attached to their original exercise. Duplicate replacements and edits to completed workouts are rejected.

Verification: typecheck, 47 domain/repository/storage tests, and browser checks of starting, recording, editing goals, next exercise, replacement, and per-dumbbell entry. New tests cover persisted targets, legacy plans, invalid-write rollback, unchanged saved routines, completed workout protection, comparison selection and warmup exclusion.
