import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Browser origins allowed to call the API. Comma-separated WEB_ORIGIN, else local Next.js. */
export function corsOrigins(): string[] {
  const raw =
    process.env.WEB_ORIGIN ?? 'http://localhost:3001,http://127.0.0.1:3001';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/** Shared by `main.ts` and e2e tests so both run the same request validation. */
export function configureApp(app: INestApplication): void {
  app.enableCors({
    origin: corsOrigins(),
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      stopAtFirstError: true,
    }),
  );
}
