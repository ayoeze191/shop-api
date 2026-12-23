import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Redis } from 'ioredis';
import config from './config.js';
export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.DATABASE_URL }) });
export const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
export const productCacheKey = 'products:list:v1';
