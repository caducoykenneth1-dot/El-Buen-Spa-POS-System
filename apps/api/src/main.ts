import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { assertSecurityEnvironment, shouldExposeSwagger } from './config/security-environment';
import { PrismaQueryMetricsInterceptor, prismaQueryMetricsMiddleware } from './prisma/query-metrics';

async function bootstrap() {
  assertSecurityEnvironment();
  const app = await NestFactory.create(AppModule);
  if (process.env.PERF_QUERY_METRICS === 'true') {
    app.use(prismaQueryMetricsMiddleware);
    app.useGlobalInterceptors(new PrismaQueryMetricsInterceptor());
  }
  const trustProxyHops = process.env.TRUST_PROXY_HOPS === undefined
    ? 0
    : Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 3) {
    throw new Error('TRUST_PROXY_HOPS must be an integer from 0 to 3');
  }
  app.getHttpAdapter().getInstance().set('trust proxy', trustProxyHops);

  // Security
  app.use(helmet());
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // API prefix
  app.setGlobalPrefix('api');

  // Swagger documentation
  if (shouldExposeSwagger()) {
    const config = new DocumentBuilder()
      .setTitle('Spa POS API')
      .setDescription('Spa Point of Sale System API')
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('auth', 'Authentication')
      .addTag('branches', 'Branch Management')
      .addTag('users', 'User Management')
      .addTag('clients', 'Client Management')
      .addTag('services', 'Service Catalog')
      .addTag('rooms', 'Room Management')
      .addTag('appointments', 'Appointments & Scheduling')
      .addTag('pos', 'Point of Sale')
      .addTag('packages', 'Package Management')
      .addTag('staff', 'Staff & Commissions')
      .addTag('inventory', 'Inventory Management')
      .addTag('reports', 'Reports & Analytics')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }

  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`🚀 Spa POS API running on http://localhost:${port}`);
  if (shouldExposeSwagger()) {
    console.log(`📚 API Documentation: http://localhost:${port}/docs`);
  }
}

bootstrap();