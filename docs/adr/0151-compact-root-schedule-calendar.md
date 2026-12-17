# Compact root schedule calendar

The root network calendar has many doctors per day. Limit each date to three session cards and a View all sessions action when further records exist. Keep the existing doctor and facility filters.

View all opens the shared accessible modal with a search over doctor, facility, specialty, and formatted time. Show 20 records initially and reveal further batches on demand. Session details use the existing modal and return to the day list when closed, retaining its search. This bounds calendar height and the rendered daily list while preserving every filtered session.

Reuse the root-only schedule endpoint. This presentation change requires no database migration or changes to scheduling, booking, or authorization.
