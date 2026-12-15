# Attendance

Each event has a random 10-character base62 `attendanceToken`. The link is `/attendance/{token}`, with a QR
code on the event's Attendance tab (also downloadable at `/api/events/{id}/qr`).

## Check-in rules (`markAttendance`)

Evaluated server-side in this order; the client decides nothing:

1. Token format valid and event found → otherwise "Invalid attendance link."
2. `attendanceStatus = OPEN` → otherwise "Attendance is currently closed."
3. Email valid, normalised (trim, lower-case).
4. Participant is registered for **this** event → otherwise "This email is not registered for this event."
5. Insert attendance. `UNIQUE(eventId, participantId)` rejects duplicates → "Your attendance has already been recorded."

Rate limits: 10 requests/minute per IP and 5 per email per event per 5 minutes.

## Workflow

`DRAFT → PUBLISHED → (ONGOING) → ATTENDANCE_OPEN ⇄ ATTENDANCE_CLOSED → COMPLETED` (`src/features/events/state.ts`).
Attendance can be reopened after closing. Completing an event closes attendance. Anything else is rejected.

## Dashboard and corrections

Registered, present, absent and attendance rate, with search, filter and pagination (25 per page). Manual
corrections are limited to participants registered for the event and write `ATTENDANCE_MANUALLY_UPDATED` audit
entries with the before and after state. CSV export neutralises spreadsheet formula injection.
