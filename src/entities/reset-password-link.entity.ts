import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class ResetPasswordLink{
    @PrimaryGeneratedColumn()
    id!:number;

    @Column({nullable:false,})
    email!:string

    @Column({length:64})
    token!:string

    @Column({length:125,unique:true,nullable:false})
    resetUrl!:string

    @Column({default:false})
    isUsed!:boolean

    @Column({type:'timestamp'})
    expireAt!:Date
    
    @CreateDateColumn({type:'timestamp',precision:0,default:()=>'CURRENT_TIMESTAMP'})
    createdAt!:Date
}