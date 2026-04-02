import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { User } from '../../entities/user.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoginAttempts } from '../../entities/login-attempts.entity';
import { LoginAttemptsService } from 'src/services/login-attempts.service';
import { ResetPasswordLink } from '../../entities/reset-password-link.entity';
import { MailService } from '../mail/mail.service';
import { FileLogger } from 'src/services/file.logger';
import { generateKey } from 'src/services/generate-key';

@Module({
  imports:[TypeOrmModule.forFeature([User,LoginAttempts,ResetPasswordLink])],
  controllers: [AuthController],
  providers: [AuthService,LoginAttemptsService,MailService,FileLogger]
})
export class AuthModule {}
