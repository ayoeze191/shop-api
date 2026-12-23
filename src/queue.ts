import { Queue } from 'bullmq';
import { redis } from './lib.js';
export const orderQueue = new Queue('order-confirmations', { connection: redis });
