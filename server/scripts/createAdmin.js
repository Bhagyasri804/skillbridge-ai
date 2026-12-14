import bcrypt from 'bcryptjs';
import readline from 'readline';
import { runMigrations } from '../db/migrate.js';
import UserModel from '../models/userModel.js';
import ActivityModel from '../models/activityModel.js';
import { ROLES } from '../utils/authConfig.js';
import { validateEmailFormat } from '../middleware/validationMiddleware.js';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      args[key] = argv[i + 1];
      i++;
    }
  }
  return args;
}

function promptQuestion(rl, query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function main() {
  runMigrations();

  const args = parseArgs(process.argv.slice(2));
  let name = args.name || process.env.ADMIN_NAME || '';
  let email = args.email || process.env.ADMIN_EMAIL || '';
  let password = args.password || process.env.ADMIN_PASSWORD || '';

  if (!name || !email || !password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    if (!name) name = await promptQuestion(rl, 'Admin Full Name: ');
    if (!email) email = await promptQuestion(rl, 'Admin Email: ');
    if (!password) password = await promptQuestion(rl, 'Admin Password (min 6 chars): ');
    rl.close();
  }

  name = name.trim();
  email = email.trim().toLowerCase();

  if (name.length < 2) {
    console.error('Error: Admin name must be at least 2 characters.');
    process.exit(1);
  }
  if (!validateEmailFormat(email)) {
    console.error('Error: Valid email address is required.');
    process.exit(1);
  }
  if (!password || password.length < 6) {
    console.error('Error: Password must be at least 6 characters.');
    process.exit(1);
  }

  const existing = UserModel.findByEmail(email);
  if (existing) {
    const updated = UserModel.updateRole(existing.id, { role: ROLES.ADMIN });
    UserModel.updateStatus(existing.id, true);
    console.log(`✓ Promoted existing account (${updated.email}) to ADMIN.`);
    process.exit(0);
  }

  const salt = await bcrypt.genSalt(10);
  const password_hash = await bcrypt.hash(password, salt);

  const admin = UserModel.create({
    name,
    email,
    password_hash,
    role: ROLES.ADMIN
  });

  ActivityModel.log({
    actorId: admin.id,
    actorRole: ROLES.ADMIN,
    action: 'ADMIN_BOOTSTRAPPED',
    entityType: 'user',
    entityId: admin.id,
    details: { email: admin.email }
  });

  console.log(`✓ Created ADMIN user: ${admin.name} <${admin.email}>`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to create admin:', err);
  process.exit(1);
});
