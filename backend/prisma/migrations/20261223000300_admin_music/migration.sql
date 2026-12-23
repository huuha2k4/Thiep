BEGIN;

CREATE TABLE "music_library_tracks" (
    "key" VARCHAR(64) PRIMARY KEY,
    "label" VARCHAR(100) NOT NULL,
    "object_key" TEXT NOT NULL UNIQUE,
    "mime_type" VARCHAR(50) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "music_library_tracks_size_check" CHECK ("size_bytes" > 0 AND "size_bytes" <= 12582912),
    CONSTRAINT "music_library_tracks_label_check" CHECK (length(btrim("label")) > 0)
);

CREATE INDEX "music_library_tracks_enabled_label_idx" ON "music_library_tracks"("enabled", "label");

COMMIT;
