-- Fix: Add UNIQUE constraint to spectral_indices for ON CONFLICT support
-- The existing index idx_spectral_indices_image_id_name is not UNIQUE

DROP INDEX IF EXISTS idx_spectral_indices_image_id_name;

ALTER TABLE spectral_indices
    ADD CONSTRAINT spectral_indices_image_id_name_unique UNIQUE (image_id, index_name);
