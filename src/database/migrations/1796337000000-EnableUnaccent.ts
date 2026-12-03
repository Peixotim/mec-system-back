import type { MigrationInterface, QueryRunner } from 'typeorm';

export class EnableUnaccent1796337000000 implements MigrationInterface {
  name = 'EnableUnaccent1796337000000';

  async up(queryRunner: QueryRunner) {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS unaccent');
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('DROP EXTENSION IF EXISTS unaccent');
  }
}
