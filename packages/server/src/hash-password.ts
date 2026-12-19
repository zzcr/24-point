import { hashPassword } from './auth';

/** 用法：pnpm --filter @starsprout/server exec tsx src/hash-password.ts '你的强口令' */
const password = process.argv[2];
if (!password || password.length < 12) {
  console.error('请提供至少 12 位的管理员口令');
  process.exit(1);
}
console.log(hashPassword(password));
