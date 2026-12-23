import { createApp } from './app.js';
import config from './config.js';
import { prisma, redis } from './lib.js';
import { orderQueue } from './queue.js';
const server = createApp().listen(config.PORT, () => console.log(`API listening on ${config.PORT}`));
async function shutdown() { console.log('SIGTERM received; stopping API'); server.close(async () => { await orderQueue.close(); await redis.quit(); await prisma.$disconnect(); process.exit(0); }); }
process.once('SIGTERM', shutdown); process.once('SIGINT', shutdown);
