import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FileLogger } from 'src/services/file.logger';
import { LoginAttemptsService } from 'src/services/login-attempts.service';
import { User } from 'src/entities/user.entity';
import { hashKey } from 'src/services/hash-key';
import { Repository } from 'typeorm';

@Injectable()
export class ApiTokenGuard implements CanActivate {
    
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    private readonly loginAttemptsService:LoginAttemptsService,
    private readonly logger: FileLogger
  ) {this.logger.setCustomContext(ApiTokenGuard.name)}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const userEmail = req.body?.email;
    const ip = (req.ip === '::1' ? '127.0.0.1' : req.ip) || '0.0.0.0';
    const key = req.headers['x-api-key'];

    const user = await this.userRepo.findOne({
      where: { email: userEmail },
    });

    if (!user) {
      this.loginAttemptsService.checkAndRecord(ip);
      this.logger.error(`User not found : ${userEmail}`)
      throw new UnauthorizedException(`User not found : ${userEmail}`);
    }

    const hashedKey = hashKey(key);

    if (hashedKey === user.key) {
      return true;
    }

    await this.loginAttemptsService.checkAndRecord(ip);
    this.logger.warn(`User :${userEmail} passed Invalid login key : ${key}`)
    throw new UnauthorizedException('Invalid Key');
  }
}
