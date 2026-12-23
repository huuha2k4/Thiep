BEGIN;

CREATE TYPE "card_status" AS ENUM ('DRAFT', 'PUBLISHED');
CREATE TYPE "media_status" AS ENUM ('PENDING', 'READY');

CREATE TABLE "cards" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
    "template_key" VARCHAR(50) NOT NULL,
    "template_version" INTEGER NOT NULL DEFAULT 1,
    "title" VARCHAR(150) NOT NULL,
    "slug" VARCHAR(64) NOT NULL UNIQUE,
    "content" JSONB NOT NULL,
    "status" "card_status" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "cards_publication_check" CHECK (("status" = 'PUBLISHED') = ("published_at" IS NOT NULL)),
    CONSTRAINT "cards_content_check" CHECK (jsonb_typeof("content") = 'object'),
    CONSTRAINT "cards_version_check" CHECK ("template_version" > 0),
    CONSTRAINT "cards_title_check" CHECK (length(btrim("title")) > 0)
);

CREATE TABLE "media_assets" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "card_id" UUID NOT NULL REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
    "upload_id" UUID NOT NULL,
    "object_key" TEXT NOT NULL UNIQUE,
    "original_filename" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(50) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "status" "media_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "media_assets_card_id_upload_id_key" UNIQUE ("card_id", "upload_id"),
    CONSTRAINT "media_assets_size_check" CHECK ("size_bytes" BETWEEN 1 AND 8388608),
    CONSTRAINT "media_assets_mime_check" CHECK ("mime_type" IN ('image/jpeg', 'image/png', 'image/webp'))
);

CREATE TABLE "media_cleanup_jobs" (
    "object_key" TEXT PRIMARY KEY,
    "user_id" UUID NOT NULL,
    "card_id" UUID NOT NULL,
    "media_id" UUID NOT NULL,
    "purge_after" TIMESTAMPTZ(6) NOT NULL,
    "next_attempt_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "last_failure_at" TIMESTAMPTZ(6)
);

CREATE INDEX "cards_user_id_updated_at_id_idx" ON "cards"("user_id", "updated_at" DESC, "id" DESC);
CREATE INDEX "media_assets_card_id_created_at_idx" ON "media_assets"("card_id", "created_at");
CREATE INDEX "media_cleanup_jobs_next_attempt_at_idx" ON "media_cleanup_jobs"("next_attempt_at");
CREATE INDEX "media_cleanup_jobs_user_id_card_id_media_id_idx" ON "media_cleanup_jobs"("user_id", "card_id", "media_id");

COMMIT;
