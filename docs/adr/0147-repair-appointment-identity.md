# 0147. Repair a stale appointment ID sequence

Booking failed when PostgreSQL generated an appointment ID already present in the table. Explicit ID inserts can leave the identity sequence behind the stored IDs. Patient and facility booking share this sequence.

The migration briefly locks `appointments` and advances the sequence past the highest stored ID when its next value could reuse an existing ID. The identity restart is transactional. Empty tables and sequences already ahead of stored IDs keep their current next value.

Apply through the normal deployment after completing the database backup. When importing appointments with explicit IDs, make sequence alignment part of the import before reopening booking.
