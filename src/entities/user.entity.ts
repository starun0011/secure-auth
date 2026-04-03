import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class User {

    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ unique: true, nullable: false })
    email!: string;

    @Column({nullable: false })
    password!: string;

    @Column({ length: 64, unique: true, nullable: false })
    key!: string;

    @CreateDateColumn({type:'timestamp', precision:0, default: ()=> 'CURRENT_TIMESTAMP'})
    createdAt!:Date
}