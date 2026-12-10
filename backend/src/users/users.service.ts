import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { User, type UserDocument } from './user.schema.js';

const DUPLICATE_KEY = 11000;

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly model: Model<User>) {}

  async create(data: { email: string; name: string; password: string }): Promise<UserDocument> {
    try {
      return await this.model.create(data);
    } catch (err) {
      if ((err as { code?: number }).code === DUPLICATE_KEY) {
        throw new ConflictException('Email already registered');
      }
      throw err;
    }
  }

  findByEmailWithPassword(email: string): Promise<UserDocument | null> {
    return this.model.findOne({ email }).select('+password').exec();
  }

  findById(id: string): Promise<UserDocument | null> {
    return this.model.findById(id).exec();
  }
}
