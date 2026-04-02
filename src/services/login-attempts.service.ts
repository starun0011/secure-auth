import { ForbiddenException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { LoginAttempts } from "../entities/login-attempts.entity";
import { MoreThan, Repository } from "typeorm";

@Injectable()
export class LoginAttemptsService {
    private readonly MAX_ATTEMPTS = 3;
    private readonly BLOCK_HOURS = 24;

    constructor(@InjectRepository(LoginAttempts) private readonly loginAttemptsRepo: Repository<LoginAttempts>) { }

    async checkAndRecord(ip: string) {
        const windowStart = new Date(Date.now() - (this.BLOCK_HOURS * 60 * 60 * 1000));

        let record = await this.loginAttemptsRepo.findOne({
            where: { ip, createdAt: MoreThan(windowStart), isDeleted: false },
            order: { createdAt: 'DESC' },
        });

        if (!record) {
            record = this.loginAttemptsRepo.create({ ip, attempts:1});
            await this.loginAttemptsRepo.save(record);
            return;
        }

        // agar blocked hai to attempt na badhao 
        if (record.isBlocked) {
            throw new ForbiddenException(`Your IP ${ip} is blocked. Try after 24 hours.`);
        }

        record.attempts += 1;

        if (record.attempts >= this.MAX_ATTEMPTS) record.isBlocked = true;
        

        await this.loginAttemptsRepo.save(record);

        if (record.isBlocked) {
            throw new ForbiddenException(`Your IP ${ip} is blocked. Try after 24 hours.`);
        }
    }

    async deleteLoginAttempts(ip:string){
        await this.loginAttemptsRepo.update({ip},{isDeleted:true})
    }

    async isBlocked(ip:string){
        const record = await this.loginAttemptsRepo.findOne({
            where:{ip:ip, isDeleted:false},
            order:{createdAt:'DESC'}
        })
        if (!record) return;
        if(record?.isBlocked){
            throw new ForbiddenException('Your IP is blocked. Try after 24 hours.');
        }
        return
    }

}