import { Router } from 'express';
import crypto from 'node:crypto';
import { execute, queryAll } from '../db';
import { authenticate, requirePermission } from '../middleware/auth';
import { eventBus } from '../events/eventBus';

const router = Router();

router.get('/', authenticate, requirePermission('quality:read'), (_req, res) => {
  const complianceDocs = queryAll(
    `SELECT c.*, s.code as site_code FROM compliance_documents c LEFT JOIN sites s ON s.id = c.site_id ORDER BY c.expiry_date ASC`
  );
  const ncrs = queryAll(
    `SELECT n.*, s.code as site_code, p.code as project_code
     FROM ncrs n
     JOIN sites s ON s.id = n.site_id
     LEFT JOIN projects p ON p.id = n.project_id
     ORDER BY n.created_at DESC`
  );
  const capas = queryAll(
    `SELECT c.*, s.code as site_code, n.ncr_number
     FROM capas c
     JOIN sites s ON s.id = c.site_id
     LEFT JOIN ncrs n ON n.id = c.ncr_id
     ORDER BY c.due_date ASC`
  );
  const audits = queryAll(
    `SELECT a.*, s.code as site_code FROM audits a JOIN sites s ON s.id = a.site_id ORDER BY a.scheduled_date ASC`
  );
  const spcMetrics = queryAll(
    `SELECT sp.*, l.code as line_code FROM spc_metrics sp JOIN production_lines l ON l.id = sp.line_id ORDER BY sp.sample_time ASC`
  );

  res.json({ complianceDocs, ncrs, capas, audits, spcMetrics });
});

router.post('/ncrs', authenticate, requirePermission('quality'), (req, res) => {
  const { title, site_id, project_id, severity, defect_mode, qty_affected, containment_action, root_cause_5why, fishbone_category } = req.body;
  if (!title || !site_id || !defect_mode) {
    res.status(400).json({ error: 'title, site_id, and defect_mode are required' });
    return;
  }
  const id = `ncr-${crypto.randomUUID().slice(0, 6)}`;
  const ncrNumber = `NCR-2026-${Math.floor(100 + Math.random() * 899)}`;
  const now = new Date().toISOString();

  execute(
    `INSERT INTO ncrs (id, ncr_number, title, site_id, project_id, severity, status, defect_mode, qty_affected, containment_action, root_cause_5why, fishbone_category, owner_name, created_at, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, 'Open', ?, ?, ?, ?, ?, ?, ?, 0)`,
    [id, ncrNumber, title, site_id, project_id || null, severity || 'Major', defect_mode, Number(qty_affected || 1), containment_action || 'Pending containment', root_cause_5why || 'Investigation initiated', fishbone_category || 'Process', req.user!.name, now.slice(0, 10)]
  );

  const notifId = `not-${crypto.randomUUID().slice(0, 6)}`;
  execute(
    `INSERT INTO notifications (id, user_id, role_target, severity, category, title, message, entity_type, entity_id, is_read, created_at)
     VALUES (?, NULL, 'Quality and Compliance', ?, 'NCR Created', ?, ?, 'ncr', ?, 0, ?)`,
    [notifId, severity === 'Critical' ? 'critical' : 'warning', `New ${severity || 'Major'} NCR: ${ncrNumber}`, title, id, now]
  );

  eventBus.emit({
    id: notifId,
    type: 'QUALITY_ALERT',
    title: `NCR Logged: ${ncrNumber}`,
    message: `${title} (${qty_affected || 1} units affected)`,
    severity: severity === 'Critical' ? 'critical' : 'warning',
    isLive: true,
    siteId: site_id,
    payload: { ncrId: id, ncrNumber },
    timestamp: now,
  });

  res.status(201).json({ id, ncr_number: ncrNumber });
});

router.patch('/ncrs/:id/status', authenticate, requirePermission('quality'), (req, res) => {
  const { status } = req.body;
  execute(`UPDATE ncrs SET status = ?, is_demo = 0 WHERE id = ?`, [status, req.params.id]);
  res.json({ ok: true });
});

router.post('/capas', authenticate, requirePermission('quality'), (req, res) => {
  const { ncr_id, title, site_id, eight_d_stage, due_date } = req.body;
  if (!title || !site_id) {
    res.status(400).json({ error: 'title and site_id are required' });
    return;
  }
  const id = `capa-${crypto.randomUUID().slice(0, 6)}`;
  const capaNumber = `CAPA-2026-${Math.floor(100 + Math.random() * 899)}`;
  execute(
    `INSERT INTO capas (id, capa_number, ncr_id, title, site_id, owner_name, status, eight_d_stage, due_date, effectiveness_verified, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, 'Open', ?, ?, 0, 0)`,
    [id, capaNumber, ncr_id || null, title, site_id, req.user!.name, eight_d_stage || 'D3 - Interim Containment', due_date || '2027-01-15']
  );
  res.status(201).json({ id, capa_number: capaNumber });
});

router.patch('/capas/:id/verify', authenticate, requirePermission('quality'), (req, res) => {
  execute(`UPDATE capas SET status = 'Closed', eight_d_stage = 'D8 - Closure & Recognition', effectiveness_verified = 1, is_demo = 0 WHERE id = ?`, [req.params.id]);
  res.json({ ok: true });
});

export default router;
