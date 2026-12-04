import { MigrationInterface, QueryRunner } from 'typeorm';

export class Inspections1796352289274 implements MigrationInterface {
  name = 'Inspections1796352289274';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "inspection_damages" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "inspectionId" uuid NOT NULL, "stage" character varying(8) NOT NULL, "part" character varying(20) NOT NULL, "kind" character varying(7) NOT NULL, "note" character varying(300) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_bf3c9e410b476c5ff7787f23352" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_af17285c24deb57140d898cecd" ON "inspection_damages"  ("inspectionId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "inspection_photos" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "inspectionId" uuid NOT NULL, "damageId" uuid, "stage" character varying(8) NOT NULL, "view" character varying(9) NOT NULL, "fileKey" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_44faef4ea0904da59d462a5ef0e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6ff9893bcd2ff6203e7576f15e" ON "inspection_photos"  ("inspectionId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_690818cc86cee18a8a9280e7b7" ON "inspection_photos"  ("damageId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "inspections" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "orderId" uuid NOT NULL, "fuelLevel" character varying(13) NOT NULL, "items" jsonb NOT NULL, "warningLights" jsonb NOT NULL, "belongings" text NOT NULL, "notes" text NOT NULL, "revision" integer NOT NULL, "acceptedAt" TIMESTAMP WITH TIME ZONE, "acceptedBy" character varying(9), "signerName" character varying(80), "signatureKey" text, "delivery" jsonb, "deliveredAt" TIMESTAMP WITH TIME ZONE, "receiverName" character varying(80), "receiverSignatureKey" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_e2f229d63920c8f06413ead5260" UNIQUE ("orderId"), CONSTRAINT "REL_e2f229d63920c8f06413ead526" UNIQUE ("orderId"), CONSTRAINT "PK_a484980015782324454d8c88abe" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_damages" ADD CONSTRAINT "FK_af17285c24deb57140d898cecd8" FOREIGN KEY ("inspectionId") REFERENCES "inspections"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_photos" ADD CONSTRAINT "FK_6ff9893bcd2ff6203e7576f15e9" FOREIGN KEY ("inspectionId") REFERENCES "inspections"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_photos" ADD CONSTRAINT "FK_690818cc86cee18a8a9280e7b71" FOREIGN KEY ("damageId") REFERENCES "inspection_damages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspections" ADD CONSTRAINT "FK_e2f229d63920c8f06413ead5260" FOREIGN KEY ("orderId") REFERENCES "service_orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "inspections" DROP CONSTRAINT "FK_e2f229d63920c8f06413ead5260"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_photos" DROP CONSTRAINT "FK_690818cc86cee18a8a9280e7b71"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_photos" DROP CONSTRAINT "FK_6ff9893bcd2ff6203e7576f15e9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_damages" DROP CONSTRAINT "FK_af17285c24deb57140d898cecd8"`,
    );
    await queryRunner.query(`DROP TABLE "inspections"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_690818cc86cee18a8a9280e7b7"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6ff9893bcd2ff6203e7576f15e"`);
    await queryRunner.query(`DROP TABLE "inspection_photos"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_af17285c24deb57140d898cecd"`);
    await queryRunner.query(`DROP TABLE "inspection_damages"`);
  }
}
