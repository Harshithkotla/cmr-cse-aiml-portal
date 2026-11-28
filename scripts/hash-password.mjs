import crypto from 'node:crypto';
import readline from 'node:readline';

function hashPassword(password) {
  const iterations = 120000;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256').toString('hex');
  return `pbkdf2$${iterations}$${salt}$${hash}`;
}

const argPass = process.argv[2];
if (argPass) {
  console.log(hashPassword(argPass));
  process.exit(0);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question('Enter password to hash for ADMIN_PASSWORD_HASH: ', (answer) => {
  if (!answer || answer.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }
  console.log('\nADMIN_PASSWORD_HASH=' + hashPassword(answer));
  rl.close();
});
