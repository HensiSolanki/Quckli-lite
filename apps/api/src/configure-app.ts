import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Shared by `main.ts` and e2e tests so both run the same request validation. */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      stopAtFirstError: true,
    }),
  );
}
