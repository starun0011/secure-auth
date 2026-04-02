import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { MailModule } from './modules/mail/mail.module';
import { IpVerificationMiddleware } from './middlewares/ip-verification.middleware';
import { FileLogger } from './services/file.logger';
import { LoggingInterceptor } from './interceptors/logging.interceptor';

@Module({
  imports: [TypeOrmModule.forRoot({
    type:'mysql',
    host:'localhost',
    port:3306,
    username:'root',
    password:'Admin@1234',
    database:'secure_auth',
    autoLoadEntities:true,
    synchronize:true
  }),
  ConfigModule.forRoot({
    isGlobal:true
  })
  , UserModule, AuthModule, MailModule],
  controllers: [AppController],
  providers: [AppService,FileLogger,LoggingInterceptor],
})
export class AppModule implements NestModule{ 
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(IpVerificationMiddleware).forRoutes('auth')
  }
}
