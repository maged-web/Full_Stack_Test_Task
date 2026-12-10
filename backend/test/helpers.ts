import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { User } from '../src/users/user.schema.js';

export async function createApp(options: { disableThrottle: boolean }): Promise<{
  app: INestApplication;
  userModel: Model<User>;
}> {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (options.disableThrottle) {
    builder = builder.overrideProvider(ThrottlerGuard).useValue({ canActivate: () => true });
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  const userModel = moduleRef.get<Model<User>>(getModelToken(User.name));
  await userModel.init();
  await userModel.deleteMany({});
  return { app, userModel };
}
