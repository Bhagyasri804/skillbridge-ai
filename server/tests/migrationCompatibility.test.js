import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.resolve(__dirname, '../db/migrations');

test('Additive migrations preserve existing users and assign default STUDENT role', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-mig-test-'));
  const dbPath = path.join(tempDir, 'legacy.db');
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');

  try {
    // 1. Apply 001 only (simulate legacy production database)
    db.exec(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const sql001 = fs.readFileSync(path.join(migrationsDir, '001_create_users_table.sql'), 'utf8');
    db.exec(sql001);
    db.prepare('INSERT INTO _migrations (name) VALUES (?)').run('001_create_users_table.sql');

    // Insert a legacy user before role column existed
    db.prepare(`
      INSERT INTO users (id, name, email, password_hash)
      VALUES (?, ?, ?, ?)
    `).run('legacy-user-1', 'Legacy Student', 'legacy@college.edu', '$2a$10$hashedvalue');

    // 2. Apply 002 and 003 migrations
    const sql002 = fs.readFileSync(path.join(migrationsDir, '002_add_roles_institutions_and_profiles.sql'), 'utf8');
    const sql003 = fs.readFileSync(path.join(migrationsDir, '003_create_role_workflows_tables.sql'), 'utf8');

    db.transaction(() => {
      db.exec(sql002);
      db.prepare('INSERT INTO _migrations (name) VALUES (?)').run('002_add_roles_institutions_and_profiles.sql');
      db.exec(sql003);
      db.prepare('INSERT INTO _migrations (name) VALUES (?)').run('003_create_role_workflows_tables.sql');
    })();

    // 3. Verify legacy user is preserved with STUDENT role and active status
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get('legacy-user-1');
    assert.ok(user, 'Legacy user must still exist after migrations');
    assert.equal(user.name, 'Legacy Student');
    assert.equal(user.email, 'legacy@college.edu');
    assert.equal(user.role, 'STUDENT');
    assert.equal(user.is_active, 1);

    // Verify student_profile was automatically created for legacy user
    const profile = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get('legacy-user-1');
    assert.ok(profile, 'Legacy user must receive a student_profiles record');
    assert.equal(profile.share_with_recruiters, 0, 'Consent must default to disabled (0) for privacy');
  } finally {
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
