# Workout calendar

The calendar lives in Workouts → History, alongside a list view. It uses completed workouts and their recorded localDay, not UTC-derived dates. Weeks start Monday. Month arithmetic handles leap years, year boundaries and Warsaw daylight-saving changes.

The selected month shows session count, distinct days with sessions and working-set count. Multiple sessions on one date are counted individually. Warmup sets do not contribute to the working-set total; active sessions do not appear as completed activity. Blank days indicate no completed records, without a missed-workout judgment.

Selecting a date filters the records below the calendar. Selecting it again or using Entire month clears the date filter. Today returns to the current month and selects today's local date. Month navigation spans the earliest recorded completed session through the current month; future dates are disabled.

Both views open the same existing workout details and editing flow. List and month results reveal additional records in batches of 30 instead of permanently hiding older records. Editing a workout refreshes derived calendar counts. This is a history calendar, not a scheduling or reminder system; no schema changes or data writes are required to browse it.

Validation: TypeScript and 53 tests passed, including local month boundaries, leap-year alignment, both Warsaw DST transitions, same-day sessions, active-session exclusion, working-set counts and empty-day filtering. This turn did not include visual/browser verification because the managed preview's required control-browser capability was unavailable.
