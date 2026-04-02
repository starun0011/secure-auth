import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { FileLogger } from 'src/services/file.logger';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger:FileLogger){
    this.logger.setCustomContext(LoggingInterceptor.name);
  }
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const { url, method } = req;
    this.logger.log(`Incoming Request: ${method} ${url}`);
    const start = Date.now();
    return next.handle().pipe(
      tap({
        next: () => {
          const time = Date.now() - start;
          this.logger.log(`${method} ${url} → ${time}ms`);
        },
        error: (err) => {
          const time = Date.now() - start;
          this.logger.error(`${method} ${url} → ${time}ms`);
        },
      }),
    );
  }
}
