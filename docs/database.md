# Database

PostgreSQL (Neon) through Prisma 7. Schema: `prisma/schema.prisma`. Migrations: `prisma/migrations`.

```bash
npm run db:deploy      # apply migrations (production and CI)
npm run db:migrate     # create a migration in development
```

Prisma CLI uses `DIRECT_DATABASE_URL` (see `prisma.config.ts`); the app uses the pooled `DATABASE_URL`.

## Models

| Model | Notes |
| --- | --- |
| `User`, `Session`, `Account`, `Verification`, `rateLimit` | Better Auth tables. `User.role` is `ADMIN` or `HOST`. `User.suspendedAt` is set by the platform admin |
| `OrganizerProfile` | One per organizer: unique `slug` (the `/o/{slug}` address), display name, bio, website, location. Holds no private data |
| `Event` | Unique `slug` and `attendanceToken`. `certificateCode` feeds certificate IDs |
| `Participant` | Unique normalised `email`. Participants have no platform accounts |
| `Registration` | `UNIQUE(eventId, participantId)` and `UNIQUE(eventId, registrationId)` |
| `Attendance` | `UNIQUE(eventId, participantId)`, status `PRESENT` (enum is extendable) |
| `CertificateTemplate` | `configuration` JSONB, coordinates relative to the original image size |
| `Certificate` | `UNIQUE(certificateId)`, `UNIQUE(eventId, participantId, certificateType)` |
| `AuditLog` | Append-only. No update or delete code path exists |
| `ParticipantAccess` | Hashed OTP codes and hashed participant session tokens |
| `Throttle` | Fixed-window rate limit counters |
| `Counter` | Atomic sequence for certificate IDs per event code and year |

## Integrity

- Foreign keys everywhere. Registration and attendance cascade with the event. Certificates are `Restrict`, so
  issued certificates cannot be deleted by deleting an event, participant or template.
- Indexes: `Event.slug`, `Event.attendanceToken` (unique), `Participant.email` (unique),
  `Registration(eventId)`, `Registration(participantId)`, `Attendance(eventId)`, `Attendance(participantId)`,
  `Certificate.certificateId` (unique), `Certificate(eventId)`, `Certificate(participantId)`.
- Imports run in one transaction. Certificate generation relies on the unique constraint to resolve races.
