import { MigrationInterface, QueryRunner } from 'typeorm';

export class Initial1796336426612 implements MigrationInterface {
  name = 'Initial1796336426612';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "login_attempts" ("key" text NOT NULL, "count" integer NOT NULL, "windowStartedAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_f90e70c50d5744e4d9f41dd397c" PRIMARY KEY ("key"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "quote_items" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "orderId" uuid NOT NULL, "description" character varying(120) NOT NULL, "kind" character varying(6) NOT NULL, "quantity" integer NOT NULL, "unitPriceCents" integer NOT NULL, "unitCostCents" integer NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_135ad3f02b5abcf65fb5cb20ad2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6524b5ff90ba2b9503bc4a5f13" ON "quote_items"  ("orderId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "photos" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "entryId" uuid NOT NULL, "kind" character varying(6) NOT NULL, "fileKey" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5220c45b8e32d49d767b9b3d725" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c487a770d5c4d77d5442a16645" ON "photos"  ("entryId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "service_entries" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "orderId" uuid NOT NULL, "title" character varying(80) NOT NULL, "description" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_bcf253c19bc255209be1eccb77c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3e54ebe1e3badc71068e806e4b" ON "service_entries"  ("orderId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "service_orders" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "number" SERIAL NOT NULL, "vehicleId" uuid NOT NULL, "token" uuid NOT NULL, "complaint" text NOT NULL, "mileageKm" integer NOT NULL, "status" character varying(20) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "finishedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_b8304ecb069115674a75d18542e" UNIQUE ("number"), CONSTRAINT "UQ_1448bb62c6aaa3fff5a8c60b858" UNIQUE ("token"), CONSTRAINT "PK_914aa74962ee83b10614ea2095d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0b9f8edfa56f9f5ea6443c6aa4" ON "service_orders"  ("vehicleId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b8fe29acc71691af512c6eebb6" ON "service_orders"  ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8dd728b3026f9b0d3d264d7b08" ON "service_orders"  ("finishedAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vehicles" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "customerId" uuid NOT NULL, "plate" character varying(7) NOT NULL, "brand" character varying(40) NOT NULL, "model" character varying(40) NOT NULL, "year" integer NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_ec7181ebdab798d97070122a5bf" UNIQUE ("plate"), CONSTRAINT "PK_18d8646b59304dce4af3a9e35b6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ddb00709ac9788b3ded9296f2a" ON "vehicles"  ("customerId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "customers" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(80) NOT NULL, "phone" character varying(11) NOT NULL, "accessCodeCipher" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_88acd889fbe17d0e16cc4bc9174" UNIQUE ("phone"), CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "staff" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(80) NOT NULL, "username" character varying(30) NOT NULL, "role" character varying(20) NOT NULL, "passwordHash" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_35aafb5ad218f3ff1ff70e281eb" UNIQUE ("username"), CONSTRAINT "PK_e4ee98bb552756c180aec1e854a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "sessions" ("id" uuid NOT NULL, "staffId" uuid, "customerId" uuid, "tokenHash" text NOT NULL, "previousTokenHash" text, "rotatedAt" TIMESTAMP WITH TIME ZONE, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "revokedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_bd98c365a2506103a69d61d2c1" CHECK (("staffId" IS NULL) <> ("customerId" IS NULL)), CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_05fb82e310500970fd2a0f16e3" ON "sessions"  ("staffId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8c9e57459e2423a7094db64fc3" ON "sessions"  ("customerId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "quote_items" ADD CONSTRAINT "FK_6524b5ff90ba2b9503bc4a5f134" FOREIGN KEY ("orderId") REFERENCES "service_orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "photos" ADD CONSTRAINT "FK_c487a770d5c4d77d5442a166450" FOREIGN KEY ("entryId") REFERENCES "service_entries"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_entries" ADD CONSTRAINT "FK_3e54ebe1e3badc71068e806e4b8" FOREIGN KEY ("orderId") REFERENCES "service_orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_orders" ADD CONSTRAINT "FK_0b9f8edfa56f9f5ea6443c6aa45" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicles" ADD CONSTRAINT "FK_ddb00709ac9788b3ded9296f2a8" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD CONSTRAINT "FK_05fb82e310500970fd2a0f16e35" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD CONSTRAINT "FK_8c9e57459e2423a7094db64fc3f" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sessions" DROP CONSTRAINT "FK_8c9e57459e2423a7094db64fc3f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sessions" DROP CONSTRAINT "FK_05fb82e310500970fd2a0f16e35"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicles" DROP CONSTRAINT "FK_ddb00709ac9788b3ded9296f2a8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_orders" DROP CONSTRAINT "FK_0b9f8edfa56f9f5ea6443c6aa45"`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_entries" DROP CONSTRAINT "FK_3e54ebe1e3badc71068e806e4b8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "photos" DROP CONSTRAINT "FK_c487a770d5c4d77d5442a166450"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quote_items" DROP CONSTRAINT "FK_6524b5ff90ba2b9503bc4a5f134"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_8c9e57459e2423a7094db64fc3"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_05fb82e310500970fd2a0f16e3"`);
    await queryRunner.query(`DROP TABLE "sessions"`);
    await queryRunner.query(`DROP TABLE "staff"`);
    await queryRunner.query(`DROP TABLE "customers"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_ddb00709ac9788b3ded9296f2a"`);
    await queryRunner.query(`DROP TABLE "vehicles"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8dd728b3026f9b0d3d264d7b08"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b8fe29acc71691af512c6eebb6"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_0b9f8edfa56f9f5ea6443c6aa4"`);
    await queryRunner.query(`DROP TABLE "service_orders"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_3e54ebe1e3badc71068e806e4b"`);
    await queryRunner.query(`DROP TABLE "service_entries"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c487a770d5c4d77d5442a16645"`);
    await queryRunner.query(`DROP TABLE "photos"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6524b5ff90ba2b9503bc4a5f13"`);
    await queryRunner.query(`DROP TABLE "quote_items"`);
    await queryRunner.query(`DROP TABLE "login_attempts"`);
  }
}
