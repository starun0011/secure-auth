import { Injectable, Logger, LoggerService, Scope } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class FileLogger extends Logger {
  private logFilePath = path.join(process.cwd(), 'logs', 'app.log');

  constructor() {
    super();
    fs.mkdirSync(path.dirname(this.logFilePath), { recursive: true });
  }

  setCustomContext(context:string){
    this.context=context
  }

  log(message: string) {
    super.log(message); // still print in console
    this.writeToFile('LOG', message);
  }

  error(message: string, trace?: string) {
    super.error(message, trace);
    this.writeToFile('ERROR', message, trace);
  }

  warn(message: string) {
    super.warn(message);
    this.writeToFile('WARN', message);
  }

  private writeToFile(level: string, message: string, trace?: string) {
    const logMessage = `${new Date().toISOString()} [${level}] ${message} ${
      trace || ''
    }\n`;
    fs.appendFileSync(this.logFilePath, logMessage);
  }
}
