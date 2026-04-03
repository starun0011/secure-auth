import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class LoginAttempts {

    @PrimaryGeneratedColumn()
    id!: number

    @Column({ length: 45, nullable: false })
    ip!: string

    @Column({ default: 1, type: 'smallint' })
    attempts!: number

    @Column({ default: false, type: 'boolean' })
    isBlocked!: boolean

    @Column({ type: 'boolean', default: false })
    isDeleted!: boolean

    @CreateDateColumn({ type: 'timestamp', precision: 0, default: () => 'CURRENT_TIMESTAMP', })
    createdAt!: Date
}
