import { NextFunction, Request, Response } from 'express';
import { queryOne } from '../db';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  roleCategory: 'external' | 'internal';
  department: string;
  customerId: string | null;
  supplierId: string | null;
  siteIds: string[];
  permissions: string[];
  avatarInitials: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : (req.query.token as string | undefined);

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const row = queryOne<{
    id: string;
    name: string;
    email: string;
    role_id: string;
    role_name: string;
    role_category: 'external' | 'internal';
    department: string;
    customer_id: string | null;
    supplier_id: string | null;
    site_ids_json: string;
    permissions_json: string;
    avatar_initials: string;
  }>(
    `SELECT u.id, u.name, u.email, u.role_id, r.name as role_name, r.category as role_category,
            u.department, u.customer_id, u.supplier_id, u.site_ids_json, r.permissions_json, u.avatar_initials
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.id = u.role_id
     WHERE s.token = ? AND u.is_active = 1`,
    [token]
  );

  if (!row) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }

  req.user = {
    id: row.id,
    name: row.name,
    email: row.email,
    roleId: row.role_id,
    roleName: row.role_name,
    roleCategory: row.role_category,
    department: row.department,
    customerId: row.customer_id,
    supplierId: row.supplier_id,
    siteIds: JSON.parse(row.site_ids_json || '[]'),
    permissions: JSON.parse(row.permissions_json || '[]'),
    avatarInitials: row.avatar_initials,
  };

  next();
}

export function hasPermission(user: AuthUser, required: string): boolean {
  if (user.permissions.includes('*')) return true;
  if (user.permissions.includes(required)) return true;
  const [module] = required.split(':');
  if (user.permissions.includes(module)) return true;
  return false;
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !hasPermission(req.user, permission)) {
      res.status(403).json({ error: `Access denied. Missing permission: ${permission}` });
      return;
    }
    next();
  };
}
