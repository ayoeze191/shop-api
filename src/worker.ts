import { Worker } from 'bullmq';
import { prisma, redis } from './lib.js';
const worker = new Worker('order-confirmations', async job => {
  const { orderId } = job.data as { orderId: string };
  console.log(`Fake confirmation email sent for order ${orderId}`);
  await prisma.order.update({ where: { id: orderId }, data: { status: 'CONFIRMED' } });
}, { connection: redis });
worker.on('failed', (job, error) => console.error(`Order job ${job?.id} failed`, error));
async function shutdown() { console.log('SIGTERM received; stopping worker'); await worker.close(); await redis.quit(); await prisma.$disconnect(); process.exit(0); }
process.once('SIGTERM', shutdown); process.once('SIGINT', shutdown);
