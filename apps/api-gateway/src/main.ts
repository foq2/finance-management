import { NestFactory } from '@nestjs/core';
import { AppModule } from './module/app.module';
import { ConfigType } from '@nestjs/config';
import {
  appCommonConfiguration,
  CommonLogger,
  logBootstrapInfo,
  NodeEnv,
} from '@repo/nest-common';
import { appConfiguration } from './config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const { appPort } = app.get<ConfigType<typeof appConfiguration>>(
    appConfiguration.KEY,
  );

  const { nodeEnv, frontendUrl } = app.get<
    ConfigType<typeof appCommonConfiguration>
  >(appCommonConfiguration.KEY);

  const logger = app.get(CommonLogger);
  app.useLogger(logger);

  const allowedOrigins = frontendUrl
    ? frontendUrl
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : false;

  app.enableCors({
    origin:
      nodeEnv === NodeEnv.Local || nodeEnv === NodeEnv.Development
        ? true
        : allowedOrigins,
    credentials: true,
  });

  await app.listen(appPort);

  logBootstrapInfo(app, { appPort, logger, nodeEnv });
}
bootstrap();
