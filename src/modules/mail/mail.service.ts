import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer'

@Injectable()
export class MailService {
     transporter:nodemailer.Transporter;

     constructor(private readonly config: ConfigService) {
        this.transporter = nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: 587,
          secure: false,
          auth: {
            user: this.config.get('MAIL_USERNAME'),
            pass: this.config.get('MAIL_PASSWORD'),
          },
          requireTLS: true,
          tls: {
            minVersion: 'TLSv1.2',
            rejectUnauthorized: true,
          },
          connectionTimeout: 30_000,
          greetingTimeout: 30_000,
        });
      }

}
