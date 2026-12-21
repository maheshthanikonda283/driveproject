import { Router } from 'express';
import crypto from 'node:crypto';
import { execute, queryAll } from '../db';
import { authenticate, requirePermission } from '../middleware/auth';
import { eventBus } from '../events/eventBus';

const router = Router();

// Collaboration: Documents & Threads
router.get('/collaboration', authenticate, (req, res) => {
  const user = req.user!;
  const documents = queryAll(
    `SELECT d.*, p.code as project_code FROM documents d LEFT JOIN projects p ON p.id = d.project_id ORDER BY d.updated_at DESC`
  );
  const threads = queryAll(
    `SELECT t.*, p.code as project_code FROM threads t LEFT JOIN projects p ON p.id = t.project_id ORDER BY t.updated_at DESC`
  );
  const messages = queryAll(`SELECT * FROM thread_messages ORDER BY created_at ASC`);

  const filteredDocs = user.roleName === 'Customer' && user.customerId
    ? documents.filter((d) => {
        const proj = queryAll<{ customer_id: string }>(`SELECT customer_id FROM projects WHERE id = ?`, [d.project_id]);
        return proj[0]?.customer_id === user.customerId;
      })
    : documents;

  res.json({ documents: filteredDocs, threads, messages });
});

router.post('/threads/:id/messages', authenticate, (req, res) => {
  const { body, attachment_name } = req.body;
  if (!body) {
    res.status(400).json({ error: 'Message body is required' });
    return;
  }
  const id = `tm-${crypto.randomUUID().slice(0, 6)}`;
  const now = new Date().toISOString();
  execute(
    `INSERT INTO thread_messages (id, thread_id, author_name, author_role, body, attachment_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, req.params.id, req.user!.name, req.user!.roleName, body, attachment_name || null, now]
  );
  execute(`UPDATE threads SET updated_at = ? WHERE id = ?`, [now, req.params.id]);
  res.status(201).json({ id });
});

router.patch('/documents/:id/approve', authenticate, requirePermission('engineering'), (req, res) => {
  execute(`UPDATE documents SET approval_status = 'Approved', updated_at = ?, is_demo = 0 WHERE id = ?`, [new Date().toISOString().slice(0, 10), req.params.id]);
  eventBus.emit({
    id: `evt-${crypto.randomUUID().slice(0, 6)}`,
    type: 'DOCUMENT_APPROVAL',
    title: 'Document Approved',
    message: `Document ${req.params.id} approved by ${req.user!.name}`,
    severity: 'info',
    isLive: true,
    payload: { documentId: req.params.id },
    timestamp: new Date().toISOString(),
  });
  res.json({ ok: true });
});

// Analytics & Predictive Insights
router.get('/analytics', authenticate, (_req, res) => {
  const projects = queryAll(`SELECT * FROM projects`);
  const lines = queryAll(`SELECT l.*, s.code as site_code FROM production_lines l JOIN sites s ON s.id = l.site_id`);
  const suppliers = queryAll(`SELECT * FROM suppliers`);
  const forecasts = queryAll(`SELECT f.*, c.name as customer_name, p.code as project_code FROM forecasts f JOIN customer_accounts c ON c.id = f.customer_id JOIN projects p ON p.id = f.project_id`);
  const ncrs = queryAll(`SELECT defect_mode, SUM(qty_affected) as total_defects FROM ncrs GROUP BY defect_mode ORDER BY total_defects DESC`);

  const insights = [
    {
      id: 'ins-1',
      category: 'Delivery Risk',
      severity: 'high',
      title: 'NPI-SIC-800 Delivery Risk Flag',
      detail: 'Guadalajara Inverter Line OEE at 76.8% combined with Infineon SiC MOSFET allocation shortage threatens Jan 20 target.',
      recommendation: 'Expedite ECO-2026-041 Wolfspeed dual-source qualification.',
    },
    {
      id: 'ins-2',
      category: 'Quality Risk',
      severity: 'medium',
      title: 'Stuttgart CNC Housing Tolerance Drift',
      detail: 'Precision Enclosures Ltd (Grade C, 410 PPM) caused 2 consecutive dimensional NCRs on EndoBot Wrist Actuator.',
      recommendation: 'Enforce 100% incoming CMM screening and trigger supplier Gage R&R.',
    },
    {
      id: 'ins-3',
      category: 'Capacity Constraint',
      severity: 'medium',
      title: '2027-Q1 800V Inverter Capacity Gap',
      detail: 'Customer forecast (3,500 units) exceeds committed Guadalajara capacity (2,900 units) by 600 units.',
      recommendation: 'Evaluate Austin SMT Line 2 overflow allocation.',
    },
  ];

  res.json({ projects, lines, suppliers, forecasts, defectPareto: ncrs, insights });
});

// Administration: Connectors, Sync Logs, Users, Roles, Activity Audit
router.get('/admin', authenticate, requirePermission('*'), (_req, res) => {
  const connectors = queryAll(`SELECT * FROM integration_connectors ORDER BY system_type ASC`);
  const syncLogs = queryAll(
    `SELECT sl.*, ic.system_type, ic.name as connector_name
     FROM sync_logs sl JOIN integration_connectors ic ON ic.id = sl.connector_id
     ORDER BY sl.created_at DESC LIMIT 30`
  );
  const users = queryAll(
    `SELECT u.id, u.name, u.email, u.department, u.is_active, u.last_login, r.name as role_name, r.category as role_category
     FROM users u JOIN roles r ON r.id = u.role_id ORDER BY r.category DESC, u.name ASC`
  );
  const roles = queryAll(`SELECT * FROM roles ORDER BY category DESC, name ASC`);
  const activity = queryAll(`SELECT * FROM activity_history ORDER BY created_at DESC LIMIT 40`);

  res.json({ connectors, syncLogs, users, roles, activity });
});

router.post('/admin/connectors/:id/sync', authenticate, requirePermission('*'), (req, res) => {
  const now = new Date().toISOString();
  const processed = Math.floor(15 + Math.random() * 85);
  execute(`UPDATE integration_connectors SET last_sync_at = ?, records_synced = records_synced + ? WHERE id = ?`, [now, processed, req.params.id]);
  const logId = `sl-${crypto.randomUUID().slice(0, 6)}`;
  execute(
    `INSERT INTO sync_logs (id, connector_id, status, records_processed, message, created_at) VALUES (?, ?, 'Success', ?, ?, ?)`,
    [logId, req.params.id, processed, `Manual synchronization triggered by ${req.user!.name}`, now]
  );

  eventBus.emit({
    id: logId,
    type: 'CONNECTOR_SYNC',
    title: `Connector Synced: ${req.params.id}`,
    message: `Processed ${processed} records successfully`,
    severity: 'info',
    isLive: true,
    payload: { connectorId: req.params.id, processed },
    timestamp: now,
  });

  res.json({ ok: true, processed });
});

export default router;
