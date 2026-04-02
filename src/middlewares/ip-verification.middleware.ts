import {  Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { FileLogger } from 'src/services/file.logger';

@Injectable()
export class IpVerificationMiddleware implements NestMiddleware {
  constructor(private readonly logger: FileLogger) {
    this.logger.setCustomContext(IpVerificationMiddleware.name)
  }
  use(req: Request, res: Response, next: NextFunction) {
    const allowed_ip = ['127.0.0.1', '::1'];
    // const allowed_ip = ['::2'];
    const ip = req.ip as string;
    if (allowed_ip.includes(ip)) {
      return next();
    }
    this.logger.warn(`Restricted IP : ${ip} attempted to exccess.`);
    throw new UnauthorizedException('Access from your IP is restricted.');
  }
}
