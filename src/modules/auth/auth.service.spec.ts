import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../../entities/user.entity';
import { LoginAttempts } from '../../entities/login-attempts.entity';
import { ResetPasswordLink } from '../../entities/reset-password-link.entity';
import { FileLogger } from '../../services/file.logger';
import { LoginAttemptsService } from '../../services/login-attempts.service';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../mail/mail.service';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as emailValidatorModule from 'src/services/email-validator';
import * as generateKeyModule from 'src/services/generate-key';
import * as hashKeyModule from 'src/services/hash-key';
import { BadRequestException, ConflictException, NotFoundException, UnauthorizedException } from '@nestjs/common';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: jest.Mocked<Repository<User>>;
  let loginAttemptsRepo: jest.Mocked<Repository<LoginAttempts>>;
  let resetPasswordLinkRepo: jest.Mocked<Repository<ResetPasswordLink>>;
  let loginAttemptsService: jest.Mocked<LoginAttemptsService>;
  let mailService: jest.Mocked<MailService>;
  let configService: jest.Mocked<ConfigService>;
  let logger: jest.Mocked<FileLogger>;

  const mockUserRepo = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockLoginAttemptsRepo = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockResetPasswordLinkRepo = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };

  const mockLogger = {
    setCustomContext: jest.fn(),
    log: jest.fn(),
    error: jest.fn(),
  };

  const mockLoginAttemptsService = {
    isBlocked: jest.fn(),
    checkAndRecord: jest.fn(),
    deleteLoginAttempts: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn(),
  };

  const mockMailService = {
    transporter: {
      sendMail: jest.fn().mockReturnValue({ catch: jest.fn() }),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepo,
        },
        {
          provide: getRepositoryToken(LoginAttempts),
          useValue: mockLoginAttemptsRepo,
        },
        {
          provide: getRepositoryToken(ResetPasswordLink),
          useValue: mockResetPasswordLinkRepo,
        },
        {
          provide: FileLogger,
          useValue: mockLogger,
        },
        {
          provide: LoginAttemptsService,
          useValue: mockLoginAttemptsService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: MailService,
          useValue: mockMailService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    userRepo = module.get(getRepositoryToken(User));
    loginAttemptsRepo = module.get(getRepositoryToken(LoginAttempts));
    resetPasswordLinkRepo = module.get(getRepositoryToken(ResetPasswordLink));
    loginAttemptsService = module.get(LoginAttemptsService);
    mailService = module.get(MailService);
    configService = module.get(ConfigService);
    logger = module.get(FileLogger);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('registerUser', () => {
    it('should register user successfully', async () => {
      jest.spyOn(emailValidatorModule, 'emailValidator').mockResolvedValue(true);
      mockUserRepo.findOne.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
      jest.spyOn(generateKeyModule, 'generateKey').mockResolvedValue('plainKey');
      jest.spyOn(hashKeyModule, 'hashKey').mockReturnValue('hashedKey');
      mockUserRepo.create.mockReturnValue({
        email: 'test@mail.com',
        password: 'hashedPassword',
        key: 'hashedKey',
      } as any);
      mockUserRepo.save.mockResolvedValue({} as any);

      const result = await service.registerUser({
        email: 'test@mail.com',
        password: '123456',
      });

      expect(mockUserRepo.save).toHaveBeenCalled();
      expect(result).toEqual({
        message: 'User created successfully',
        email: 'test@mail.com',
        key: 'plainKey',
      });
    });

    it('should throw ConflictException if user already exists', async () => {
      jest.spyOn(emailValidatorModule, 'emailValidator').mockResolvedValue(true);
      mockUserRepo.findOne.mockResolvedValue({ email: 'test@mail.com' } as any);

      await expect(
        service.registerUser({
          email: 'test@mail.com',
          password: '123456',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException if email is invalid', async () => {
      jest.spyOn(emailValidatorModule, 'emailValidator').mockResolvedValue(false);

      await expect(
        service.registerUser({
          email: 'invalid@mail.com',
          password: '123456',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('loginUser', () => {
    const loginDto = { email: 'test@mail.com', password: 'password123' };
    const ip = '127.0.0.1';

    it('should login successfully', async () => {
      mockLoginAttemptsService.isBlocked.mockResolvedValue(undefined);
      mockUserRepo.findOne.mockResolvedValue({
        email: loginDto.email,
        password: 'hashedPassword',
      } as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockLoginAttemptsService.deleteLoginAttempts.mockResolvedValue(undefined);

      const result = await service.loginUser(loginDto, ip);

      expect(result.message).toBe('Loging successful!!');
      expect(mockLoginAttemptsService.deleteLoginAttempts).toHaveBeenCalledWith(ip);
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockLoginAttemptsService.isBlocked.mockResolvedValue(undefined);
      mockUserRepo.findOne.mockResolvedValue(null);

      await expect(service.loginUser(loginDto, ip)).rejects.toThrow(NotFoundException);
      expect(mockLoginAttemptsService.checkAndRecord).toHaveBeenCalledWith(ip);
    });

    it('should throw UnauthorizedException if password is incorrect', async () => {
      mockLoginAttemptsService.isBlocked.mockResolvedValue(undefined);
      mockUserRepo.findOne.mockResolvedValue({
        email: loginDto.email,
        password: 'hashedPassword',
      } as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.loginUser(loginDto, ip)).rejects.toThrow(UnauthorizedException);
      expect(mockLoginAttemptsService.checkAndRecord).toHaveBeenCalledWith(ip);
    });

    it('should rethrow error if ip is blocked', async () => {
      mockLoginAttemptsService.isBlocked.mockRejectedValue(new BadRequestException('Blocked'));

      await expect(service.loginUser(loginDto, ip)).rejects.toThrow('Blocked');
    });
  });

  describe('forgetPassword', () => {
    const forgetDto = { email: 'test@mail.com' };
    const ip = '127.0.0.1';

    it('should send reset link successfully', async () => {
      mockLoginAttemptsService.isBlocked.mockResolvedValue(undefined);
      mockUserRepo.findOne.mockResolvedValue({ email: forgetDto.email } as any);
      jest.spyOn(generateKeyModule, 'generateKey').mockResolvedValue('randomToken');
      mockResetPasswordLinkRepo.create.mockReturnValue({} as any);
      mockResetPasswordLinkRepo.save.mockResolvedValue({} as any);
      mockLoginAttemptsService.deleteLoginAttempts.mockResolvedValue(undefined);
      
      const sendMailMock = jest.fn().mockReturnValue({ catch: jest.fn() });
      mockMailService.transporter.sendMail = sendMailMock;
      mockConfigService.get.mockReturnValue('test@example.com');

      const result = await service.forgetPassword(forgetDto, ip);

      expect(result.message).toBe('Link sended successfully!!');
      expect(mockResetPasswordLinkRepo.save).toHaveBeenCalled();
      expect(mockLoginAttemptsService.deleteLoginAttempts).toHaveBeenCalledWith(ip);
    });

    it('should throw NotFoundException if user not found', async () => {
      mockLoginAttemptsService.isBlocked.mockResolvedValue(undefined);
      mockUserRepo.findOne.mockResolvedValue(null);

      await expect(service.forgetPassword(forgetDto, ip)).rejects.toThrow(NotFoundException);
      expect(mockLoginAttemptsService.checkAndRecord).toHaveBeenCalledWith(ip);
    });
  });

  describe('resetPassword', () => {
    const resetDto = { password: 'newPassword123' };
    const token = 'validToken';

    it('should reset password successfully', async () => {
      const record = { email: 'test@mail.com', expireAt: new Date(Date.now() + 10000), isUsed: false };
      mockResetPasswordLinkRepo.findOne.mockResolvedValue(record as any);
      mockUserRepo.findOne.mockResolvedValue({ email: 'test@mail.com', password: 'oldHashedPassword' } as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashedPassword');
      mockUserRepo.save.mockResolvedValue({} as any);
      mockResetPasswordLinkRepo.save.mockResolvedValue({} as any);

      const result = await service.resetPassword(resetDto, token);

      expect(result.message).toBe('Password reset successfully');
      expect(mockUserRepo.save).toHaveBeenCalled();
      expect(record.isUsed).toBe(true);
    });

    it('should throw BadRequestException if token is invalid', async () => {
      mockResetPasswordLinkRepo.findOne.mockResolvedValue(null);

      await expect(service.resetPassword(resetDto, token)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if token is expired', async () => {
      const record = { email: 'test@mail.com', expireAt: new Date(Date.now() - 10000), isUsed: false };
      mockResetPasswordLinkRepo.findOne.mockResolvedValue(record as any);

      await expect(service.resetPassword(resetDto, token)).rejects.toThrow('expired');
    });

    it('should throw BadRequestException if new password is same as old', async () => {
      const record = { email: 'test@mail.com', expireAt: new Date(Date.now() + 10000), isUsed: false };
      mockResetPasswordLinkRepo.findOne.mockResolvedValue(record as any);
      mockUserRepo.findOne.mockResolvedValue({ email: 'test@mail.com', password: 'oldHashedPassword' } as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(service.resetPassword(resetDto, token)).rejects.toThrow('same as old password');
    });
  });
});