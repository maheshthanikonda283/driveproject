import { Router } from 'express';
import crypto from 'node:crypto';
import { execute, queryAll, queryOne } from '../db';
import { authenticate } from '../middleware/auth';

const router = Router();

function hashPassword(pw: string): string {
  return crypto.createHash('sha256').update(pw).digest('hex');
}

function createSessionForUser(userId: string): string {
  const token = crypto.randomBytes(24).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  execute(
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
    [token, userId, now.toISOString(), expires.toISOString()]
  );
  execute(`UPDATE users SET last_login = ? WHERE id = ?`, [now.toISOString(), userId]);
  return token;
}

// List all demo personas for role-switcher
router.get('/personas', (_req, res) => {
  const personas = queryAll(
    `SELECT u.id, u.name, u.email, u.department, u.avatar_initials, u.customer_id, u.supplier_id,
            r.id as role_id, r.name as role_name, r.category as role_category, r.description as role_description
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.is_active = 1
     ORDER BY r.category DESC, r.name ASC`
  );
  res.json({ personas });
});

// Email/password login
router.post('/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const user = queryOne<{ id: string; password_hash: string }>(
    `SELECT id, password_hash FROM users WHERE email = ? AND is_active = 1`,
    [email]
  );

  if (!user || user.password_hash !== hashPassword(password)) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = createSessionForUser(user.id);
  res.json({ token });
});

// Demo quick-switch by userId (for evaluating all 13 RBAC dashboards)
router.post('/switch-role', (req, res) => {
  const { userId } = req.body as { userId?: string };
  if (!userId) {
    res.status(400).json({ error: 'userId is required' });
    return;
  }
  const user = queryOne<{ id: string }>(`SELECT id FROM users WHERE id = ? AND is_active = 1`, [userId]);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const token = createSessionForUser(user.id);
  res.json({ token });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.post('/logout', authenticate, (req, res) => {
  const token = req.headers.authorization?.slice(7);
  if (token) {
    execute(`DELETE FROM sessions WHERE token = ?`, [token]);
  }
  res.json({ ok: true });
});

export default router;
