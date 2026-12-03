import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('login_attempts')
export class LoginAttempt {
  @PrimaryColumn({ type: 'text' })
  key: string;

  @Column({ type: 'int' })
  count: number;

  @Column({ type: 'timestamptz' })
  windowStartedAt: Date;
}
