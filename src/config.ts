import 'dotenv/config';
import { z } from 'zod';

const env = z.object({
  DATABASE_URL: z.string().url(), REDIS_URL: z.string().url(),
  JWT_SECRET: z.string().min(16), PORT: z.coerce.number().int().positive().default(3000)
}).parse(process.env);
export default env;
