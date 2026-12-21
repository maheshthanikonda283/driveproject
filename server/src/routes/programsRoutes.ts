import { Router } from 'express';
import crypto from 'node:crypto';
import { execute, queryAll, queryOne } from '../db';
import { authenticate, requirePermission } from '../middleware/auth';
import { eventBus } from '../events/eventBus';

const router = Router();

router.get('/', authenticate, requirePermission('programs:read'), (req, res) => {
  const user = req.user!;
  const { health, siteId, search } = req.query as Record<string, string | undefined>;

  let sql = `
    SELECT p.*, pr.name as program_name, c.name as customer_name, s.name as site_name, s.code as site_code
    FROM projects p
    JOIN programs pr ON pr.id = p.program_id
    JOIN customer_accounts c ON c.id = p.customer_id
    JOIN sites s ON s.id = p.site_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (user.roleName === 'Customer' && user.customerId) {
    sql += ' AND p.customer_id = ?';
    params.push(user.customerId);
  }
  if (health) {
    sql += ' AND p.health = ?';
    params.push(health);
  }
  if (siteId) {
    sql += ' AND p.site_id = ?';
    params.push(siteId);
  }
  if (search) {
    sql += ' AND (p.name LIKE ? OR p.code LIKE ? OR pr.name LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  sql += ' ORDER BY p.code ASC';
  const projects = queryAll(sql, params);
  const programs = queryAll(`SELECT * FROM programs`);
  res.json({ projects, programs });
});

router.post('/', authenticate, requirePermission('programs'), (req, res) => {
  const { code, name, program_id, customer_id, site_id, owner_name, stage_gate, health, start_date, target_date, critical_path } = req.body;
  if (!code || !name || !program_id || !customer_id || !site_id) {
    res.status(400).json({ error: 'Missing required project fields' });
    return;
  }
  const id = `proj-${crypto.randomUUID().slice(0, 6)}`;
  execute(
    `INSERT INTO projects (id, code, name, program_id, customer_id, site_id, owner_name, stage_gate, health, planned_progress, actual_progress, start_date, target_date, critical_path, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 10, 10, ?, ?, ?, 0)`,
    [id, code, name, program_id, customer_id, site_id, owner_name || req.user!.name, stage_gate || 'Gate 1 - Concept', health || 'Green', start_date || '2026-12-21', target_date || '2027-06-30', critical_path || 'Initial NPI Kickoff']
  );

  const now = new Date().toISOString();
  eventBus.emit({
    id: `evt-${crypto.randomUUID().slice(0, 6)}`,
    type: 'PROJECT_RISK_UPDATE',
    title: `New Project Created: ${code}`,
    message: `${name} initialized at ${stage_gate || 'Gate 1 - Concept'}`,
    severity: 'info',
    isLive: true,
    customerId: customer_id,
    siteId: site_id,
    payload: { projectId: id },
    timestamp: now,
  });

  res.status(201).json({ id });
});

// Project Drill-Down Detail
router.get('/:id', authenticate, requirePermission('programs:read'), (req, res) => {
  const project = queryOne(
    `SELECT p.*, pr.name as program_name, c.name as customer_name, s.name as site_name
     FROM projects p
     JOIN programs pr ON pr.id = p.program_id
     JOIN customer_accounts c ON c.id = p.customer_id
     JOIN sites s ON s.id = p.site_id
     WHERE p.id = ?`,
    [req.params.id]
  );

  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  if (req.user!.roleName === 'Customer' && req.user!.customerId !== project.customer_id) {
    res.status(403).json({ error: 'Access denied to this customer project' });
    return;
  }

  const milestones = queryAll(`SELECT * FROM milestones WHERE project_id = ? ORDER BY planned_date ASC`, [req.params.id]);
  const boms = queryAll(`SELECT * FROM boms WHERE project_id = ?`, [req.params.id]);
  const bomItems = boms.length
    ? queryAll(`SELECT * FROM bom_items WHERE bom_id = ?`, [(boms[0] as { id: string }).id])
    : [];
  const ecos = queryAll(`SELECT * FROM ecos WHERE project_id = ? ORDER BY created_at DESC`, [req.params.id]);
  const testRecords = queryAll(`SELECT * FROM test_records WHERE project_id = ? ORDER BY updated_at DESC`, [req.params.id]);
  const documents = queryAll(`SELECT * FROM documents WHERE project_id = ? ORDER BY updated_at DESC`, [req.params.id]);

  res.json({ project, milestones, boms, bomItems, ecos, testRecords, documents });
});

// Engineering & NPI aggregate endpoints
router.get('/engineering/overview', authenticate, requirePermission('engineering:read'), (_req, res) => {
  const ecos = queryAll(
    `SELECT e.*, p.code as project_code, p.name as project_name
     FROM ecos e JOIN projects p ON p.id = e.project_id ORDER BY e.created_at DESC`
  );
  const boms = queryAll(
    `SELECT b.*, p.code as project_code, p.name as project_name
     FROM boms b JOIN projects p ON p.id = b.project_id`
  );
  const bomItems = queryAll(`SELECT * FROM bom_items`);
  const testRecords = queryAll(
    `SELECT t.*, p.code as project_code FROM test_records t JOIN projects p ON p.id = t.project_id`
  );
  res.json({ ecos, boms, bomItems, testRecords });
});

router.post('/engineering/ecos', authenticate, requirePermission('engineering'), (req, res) => {
  const { eco_number, type, project_id, title, reason, priority } = req.body;
  if (!eco_number || !project_id || !title) {
    res.status(400).json({ error: 'eco_number, project_id, and title are required' });
    return;
  }
  const id = `eco-${crypto.randomUUID().slice(0, 6)}`;
  const now = new Date().toISOString().slice(0, 10);
  execute(
    `INSERT INTO ecos (id, eco_number, type, project_id, title, reason, initiator, status, priority, created_at, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Review', ?, ?, 0)`,
    [id, eco_number, type || 'ECO', project_id, title, reason || 'Engineering optimization', req.user!.name, priority || 'Medium', now]
  );
  res.status(201).json({ id });
});

router.patch('/engineering/ecos/:id/status', authenticate, requirePermission('engineering'), (req, res) => {
  const { status } = req.body;
  execute(`UPDATE ecos SET status = ?, is_demo = 0 WHERE id = ?`, [status, req.params.id]);
  eventBus.emit({
    id: `evt-${crypto.randomUUID().slice(0, 6)}`,
    type: 'DOCUMENT_APPROVAL',
    title: `ECO Status Updated: ${status}`,
    message: `ECO ${req.params.id} moved to ${status} by ${req.user!.name}`,
    severity: 'info',
    isLive: true,
    payload: { ecoId: req.params.id, status },
    timestamp: new Date().toISOString(),
  });
  res.json({ ok: true });
});

export default router;
