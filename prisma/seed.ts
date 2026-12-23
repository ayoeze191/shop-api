import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
async function main() {
  const password = await bcrypt.hash('admin12345', 12);
  await prisma.user.upsert({ where: { email: 'admin@example.com' }, update: {}, create: { email: 'admin@example.com', password, role: Role.ADMIN } });
  await prisma.product.createMany({ data: [
    { id: 'seed-tshirt', name: 'T-shirt', description: 'Soft cotton', price: 2500, stock: 20 },
    { id: 'seed-mug', name: 'Mug', description: 'Ceramic mug', price: 1200, stock: 30 }
  ], skipDuplicates: true });
}
main().finally(() => prisma.$disconnect());
