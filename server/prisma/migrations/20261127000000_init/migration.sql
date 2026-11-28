-- CreateEnum
CREATE TYPE "role" AS ENUM ('admin', 'manager');

-- CreateTable
CREATE TABLE "category" (
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100),

    CONSTRAINT "category_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "sub_category" (
    "code" VARCHAR(20) NOT NULL,
    "category_code" VARCHAR(20) NOT NULL,

    CONSTRAINT "sub_category_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "product" (
    "id" SERIAL NOT NULL,
    "source_id" INTEGER,
    "upc_description" VARCHAR(255) NOT NULL,
    "upc_code" CHAR(12) NOT NULL,
    "sub_category_code" VARCHAR(20) NOT NULL,
    "date_added" TIMESTAMPTZ(3) NOT NULL,
    "updated_date" TIMESTAMPTZ(3) NOT NULL,
    "added_by" VARCHAR(50) NOT NULL,
    "modified_by" VARCHAR(50) NOT NULL,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_user" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "role" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "load_rejection" (
    "id" SERIAL NOT NULL,
    "line_number" INTEGER NOT NULL,
    "raw_row" TEXT NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "load_rejection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sub_category_category_code_idx" ON "sub_category"("category_code");

-- CreateIndex
CREATE UNIQUE INDEX "product_upc_code_key" ON "product"("upc_code");

-- CreateIndex
CREATE INDEX "product_sub_category_code_idx" ON "product"("sub_category_code");

-- CreateIndex
CREATE INDEX "product_source_id_idx" ON "product"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "app_user_username_key" ON "app_user"("username");

-- CreateIndex
CREATE UNIQUE INDEX "load_rejection_line_number_raw_row_key" ON "load_rejection"("line_number", "raw_row");

-- AddForeignKey
ALTER TABLE "sub_category" ADD CONSTRAINT "sub_category_category_code_fkey" FOREIGN KEY ("category_code") REFERENCES "category"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_sub_category_code_fkey" FOREIGN KEY ("sub_category_code") REFERENCES "sub_category"("code") ON DELETE RESTRICT ON UPDATE CASCADE;


-- AddCheckConstraint (manual: Prisma no modela CHECK)
-- El UPC es texto de exactamente 12 dígitos; así se conservan los ceros a la izquierda.
ALTER TABLE "product" ADD CONSTRAINT "product_upc_code_check" CHECK ("upc_code" ~ '^[0-9]{12}$');
