import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserDto } from '../user/dto/user.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from '../../entities/user.entity';
import { Repository } from 'typeorm';
import { generateKey } from 'src/services/generate-key';
import { compare, hash } from 'bcrypt';
import { emailValidator } from 'src/services/email-validator';
import { hashKey } from 'src/services/hash-key';
import { LoginAttemptsService } from 'src/services/login-attempts.service';
import { ResetPasswordLink } from '../../entities/reset-password-link.entity';
import { ForgetPasswordDto } from './dto/forget-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { FileLogger } from 'src/services/file.logger';
import { LoginAttempts } from 'src/entities/login-attempts.entity';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../mail/mail.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(LoginAttempts)
    private readonly loginAttemptsRepo: Repository<LoginAttempts>,
    @InjectRepository(ResetPasswordLink)
    private readonly resetPasswordLinkRepo: Repository<ResetPasswordLink>,
    private readonly logger: FileLogger,
    private readonly loginAttemptsService: LoginAttemptsService,
    private readonly config: ConfigService,
    private readonly mailService: MailService,
  ) {
    this.logger.setCustomContext(AuthService.name);
  }

  async registerUser(user: UserDto) {
    try {
      const isValidEmail = await emailValidator(user.email);

      if (!isValidEmail) {
        throw new BadRequestException(`Invalid email domain : ${user.email}`);
      }

      const userExist = await this.userRepo.findOne({
        where: { email: user.email },
      });

      if (userExist) {
        throw new ConflictException(`User already exists : ${user.email}`);
      }

      const hashedPassword = await hash(user.password, 10);

      const key = await generateKey();

      const hashedKey = hashKey(key);

      const newUser = this.userRepo.create({
        email: user.email,
        password: hashedPassword,
        key: hashedKey,
      });

      await this.userRepo.save(newUser);
      this.logger.log(`User : ${user.email} registered successfully.`);
      return {
        message: 'User created successfully',
        email: user.email,
        key,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        this.logger.error(error.message);
        throw error;
      } else {
        this.logger.error(error.message);
        throw new InternalServerErrorException();
      }
    }
  }

  async loginUser(user: UserDto, ip: string) {
    try {
      await this.loginAttemptsService.isBlocked(ip);

      const existUser = await this.userRepo.findOne({
        where: { email: user.email },
      });

      if (!existUser) {
        await this.loginAttemptsService.checkAndRecord(ip);
        throw new NotFoundException(`User not exist with email: ${user.email}`);
      }

      const isPasswordCorrect = await compare(
        user.password,
        existUser.password,
      );

      if (!isPasswordCorrect) {
        await this.loginAttemptsService.checkAndRecord(ip);
        throw new UnauthorizedException(
          `Invalid credentials for email: ${user.email}`,
        );
      }

      await this.loginAttemptsService.deleteLoginAttempts(ip);
      this.logger.log(`User ${user.email} logged in successfully.`);
      return {
        message: `Loging successful!!`,
        email: user.email,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        this.logger.error(error.message);
        throw error;
      } else {
        this.logger.error(error.message);
        throw new InternalServerErrorException();
      }
    }
  }

  async forgetPassword(forgetPasswordDto: ForgetPasswordDto, ip: string) {
    try {
      await this.loginAttemptsService.isBlocked(ip);

      const email = forgetPasswordDto.email;

      const user = await this.userRepo.findOne({
        where: { email: email },
      });

      if (!user) {
        await this.loginAttemptsService.checkAndRecord(ip);
        throw new NotFoundException(`No user exists with email: ${email}`);
      }

      const token = await generateKey();
      const resetUrl = `http://localhost:3000/auth/reset-password?token=${token}`;

      this.sendLinkOnMail(email, resetUrl);

      const expireAt = new Date(Date.now() + 5 * 60 * 1000);

      const resetRecord = this.resetPasswordLinkRepo.create({
        email,
        token,
        resetUrl,
        expireAt,
      });

      await this.resetPasswordLinkRepo.save(resetRecord);
      await this.loginAttemptsService.deleteLoginAttempts(ip);
      this.logger.log(
        `Password reset URL generated successfully for user: ${forgetPasswordDto.email}`,
      );
      return {
        message: 'Link sended successfully!!',
        resetUrl,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        this.logger.error(`${error.message}`);
        throw error;
      }
      this.logger.error(`${error.message}`);
      throw new InternalServerErrorException();
    }
  }

  async sendLinkOnMail(email: string, resetUrl: string) {
    const html = `
<div style="font-family: Arial, sans-serif; background:#f4f6f8; padding:20px;">
  <div style="max-width:500px; margin:auto; background:#fff; padding:30px; border-radius:10px;">
    
    <h2 style="color:#333;">Reset Your Password</h2>
    
    <p style="color:#555;">
      We received a request to reset your password. Click the button below to proceed.
    </p>

    <div style="text-align:center; margin:30px 0;">
      <a href="${resetUrl}" 
         style="background:#4CAF50; color:white; padding:12px 20px; 
                text-decoration:none; border-radius:5px; display:inline-block;">
        Reset Password
      </a>
    </div>

    <p style="color:#999; font-size:12px;">
      This link will expire in 10 minutes. If you didn't request this, ignore this email.
    </p>

    <hr style="margin:20px 0;"/>

    <p style="font-size:12px; color:#aaa;">
      © 2026 Your Company
    </p>
  </div>
</div>
`;

    this.mailService.transporter
      .sendMail({
        from: this.config.get('MAIL_USERNAME'),
        to: email,
        subject: 'Password Reset Link',
        html: html,
      })
      .catch((e) => {
        this.logger.error(`Mail Sending error: ${e.message}`);
        throw new InternalServerErrorException(e.message);
      });
    return { message: 'mail triggered' };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto, token: string) {
    try {
      const newPassword = resetPasswordDto.password;

      const record = await this.resetPasswordLinkRepo.findOne({
        where: { token, isUsed: false },
      });

      if (!record) {
        throw new BadRequestException(`Invalid password reset token: ${token}`);
      }

      if (record.expireAt < new Date()) {
        throw new BadRequestException(`Password reset token expired: ${token}`);
      }

      const user = await this.userRepo.findOne({
        where: { email: record.email },
      });

      if (!user) {
        throw new NotFoundException(
          `User not found to reset password: ${record.email}`,
        );
      }
      
      const isPasswordSame = await compare(newPassword,user.password)
      if(isPasswordSame){
        throw new BadRequestException('New password cannot be same as old password')
      }
      user.password = await hash(newPassword, 10);
      await this.userRepo.save(user);

      record.isUsed = true;
      this.resetPasswordLinkRepo.save(record);

      await this.resetPasswordLinkRepo.update(
        { email: record.email, isUsed: false },
        { isUsed: true },
      );
      this.logger.log(
        `Password reset completed successfully for user: ${record.email}`,
      );
      return {
        message: 'Password reset successfully',
      };
    } catch (error) {
      if (error instanceof HttpException) {
        this.logger.error(error.message);
        throw error;
      }
      this.logger.error(error.message);
      throw new InternalServerErrorException();
    }
  }
}
