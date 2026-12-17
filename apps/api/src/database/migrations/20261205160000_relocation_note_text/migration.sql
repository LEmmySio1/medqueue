-- Relocation notes are now encrypted. The versioned envelope is longer than the old varchar(500) limit
-- (the 500-character limit stays enforced by the API on the plaintext). varchar to text is a metadata-only change.
ALTER TABLE appointment_relocations ALTER COLUMN note TYPE text;
