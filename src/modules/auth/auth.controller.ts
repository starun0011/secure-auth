import {
  Body,
  Controller,
  Post,
  Query,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { UserDto } from '../user/dto/user.dto';
import { AuthService } from './auth.service';
import { ApiTokenGuard } from 'src/guards/api-token.guard';
import type { Request } from 'express';
import { ForgetPasswordDto } from './dto/forget-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  registerUser(@Body(new ValidationPipe()) userDto: UserDto) {
    return this.authService.registerUser(userDto);
  }

  @Post('login')
  @UseGuards(ApiTokenGuard)
  loginUser(@Req() req: Request, @Body(new ValidationPipe()) userDto: UserDto) {
    const ip = (req.ip === '::1' ? '127.0.0.1' : req.ip) || '0.0.0.0';
    return this.authService.loginUser(userDto, ip);
  }

  @Post('forget-password')
  resetPassword(
    @Req() req: Request,
    @Body(new ValidationPipe()) forgetPasswordDto: ForgetPasswordDto,
  ) {
    const ip = (req.ip === '::1' ? '127.0.0.1' : req.ip) || '0.0.0.0';
    return this.authService.forgetPassword(forgetPasswordDto, ip);
  }

  @Post('reset-password')
  changePassword(
    @Query('token') token: string,
    @Body(new ValidationPipe()) resetPasswordDto: ResetPasswordDto,
  ) {
    return this.authService.resetPassword(resetPasswordDto, token);
  }
}
