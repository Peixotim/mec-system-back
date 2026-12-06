import { MigrationInterface, QueryRunner } from 'typeorm';

export class OrderTrash1796525000000 implements MigrationInterface {
  name = 'OrderTrash1796525000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "service_orders" ADD "deletedAt" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "service_orders" DROP COLUMN "deletedAt"`);
  }
}
