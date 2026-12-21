import { Router } from 'express';
import crypto from 'node:crypto';
import { execute, queryAll } from '../db';
import { authenticate, requirePermission } from '../middleware/auth';
import { eventBus } from '../events/eventBus';

const router = Router();

router.get('/', authenticate, requirePermission('service:read'), (req, res) => {
  const user = req.user!;
  const custFilter = user.roleName === 'Customer' ? user.customerId : null;

  const rmas = queryAll(
    custFilter
      ? `SELECT r.*, c.name as customer_name FROM rmas r JOIN customer_accounts c ON c.id = r.customer_id WHERE r.customer_id = ? ORDER BY r.created_at DESC`
      : `SELECT r.*, c.name as customer_name FROM rmas r JOIN customer_accounts c ON c.id = r.customer_id ORDER BY r.created_at DESC`,
    custFilter ? [custFilter] : []
  );

  const repairCases = queryAll(
    `SELECT rc.*, r.rma_number, r.part_number, s.code as site_code
     FROM repair_cases rc
     JOIN rmas r ON r.id = rc.rma_id
     JOIN sites s ON s.id = rc.site_id`
  );

  const warrantyClaims = queryAll(
    custFilter
      ? `SELECT w.*, c.name as customer_name FROM warranty_claims w JOIN customer_accounts c ON c.id = w.customer_id WHERE w.customer_id = ?`
      : `SELECT w.*, c.name as customer_name FROM warranty_claims w JOIN customer_accounts c ON c.id = w.customer_id`,
    custFilter ? [custFilter] : []
  );

  const spareParts = queryAll(`SELECT * FROM spare_parts ORDER BY part_number ASC`);
  const eolNotices = queryAll(`SELECT * FROM eol_notices ORDER BY ltb_deadline ASC`);

  res.json({ rmas, repairCases, warrantyClaims, spareParts, eolNotices });
});

router.post('/rmas', authenticate, requirePermission('service'), (req, res) => {
  const { customer_id, project_id, part_number, serial_number, reason_code, triage_route } = req.body;
  const effectiveCustomer = req.user!.roleName === 'Customer' ? req.user!.customerId : customer_id;
  if (!effectiveCustomer || !part_number || !serial_number || !reason_code) {
    res.status(400).json({ error: 'customer_id, part_number, serial_number, and reason_code are required' });
    return;
  }

  const id = `rma-${crypto.randomUUID().slice(0, 6)}`;
  const rmaNumber = `RMA-2026-${Math.floor(400 + Math.random() * 599)}`;
  const now = new Date().toISOString();

  execute(
    `INSERT INTO rmas (id, rma_number, customer_id, project_id, part_number, serial_number, reason_code, triage_route, status, tracking_number, created_at, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Requested', NULL, ?, 0)`,
    [id, rmaNumber, effectiveCustomer, project_id || null, part_number, serial_number, reason_code, triage_route || 'Standard Triage Queue', now.slice(0, 10)]
  );

  eventBus.emit({
    id: `evt-${crypto.randomUUID().slice(0, 6)}`,
    type: 'RMA_UPDATE',
    title: `New RMA Submitted: ${rmaNumber}`,
    message: `${part_number} (${serial_number}) - ${reason_code}`,
    severity: 'info',
    isLive: true,
    customerId: effectiveCustomer,
    payload: { rmaId: id, rmaNumber },
    timestamp: now,
  });

  res.status(201).json({ id, rma_number: rmaNumber });
});

router.patch('/rmas/:id/status', authenticate, requirePermission('service'), (req, res) => {
  const { status } = req.body;
  execute(`UPDATE rmas SET status = ?, is_demo = 0 WHERE id = ?`, [status, req.params.id]);
  res.json({ ok: true });
});

router.patch('/repairs/:id/approve-quote', authenticate, requirePermission('service'), (req, res) => {
  execute(`UPDATE repair_cases SET quote_approved = 1, status = 'Repairing', is_demo = 0 WHERE id = ?`, [req.params.id]);
  res.json({ ok: true });
});

export default router;
