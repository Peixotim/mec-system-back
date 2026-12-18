import { MigrationInterface, QueryRunner } from 'typeorm';

export class QuoteApproval1797500000000 implements MigrationInterface {
  name = 'QuoteApproval1797500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "service_orders" ADD "quoteRevision" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_orders" ADD "quoteApprovedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_orders" ADD "quoteApprovedBy" character varying(80)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "service_orders" DROP COLUMN "quoteApprovedBy"`);
    await queryRunner.query(`ALTER TABLE "service_orders" DROP COLUMN "quoteApprovedAt"`);
    await queryRunner.query(`ALTER TABLE "service_orders" DROP COLUMN "quoteRevision"`);
  }
}
