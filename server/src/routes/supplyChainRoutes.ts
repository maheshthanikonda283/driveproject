import { Router } from 'express';
import crypto from 'node:crypto';
import { execute, queryAll } from '../db';
import { authenticate, requirePermission } from '../middleware/auth';
import { eventBus } from '../events/eventBus';

const router = Router();

router.get('/overview', authenticate, (req, res) => {
  const user = req.user!;

  const suppliers = user.roleName === 'Supplier' && user.supplierId
    ? queryAll(`SELECT * FROM suppliers WHERE id = ?`, [user.supplierId])
    : queryAll(`SELECT * FROM suppliers ORDER BY otd_pct DESC`);

  let poSql = `
    SELECT po.*, sup.name as supplier_name, s.code as site_code, p.code as project_code
    FROM purchase_orders po
    JOIN suppliers sup ON sup.id = po.supplier_id
    JOIN sites s ON s.id = po.site_id
    LEFT JOIN projects p ON p.id = po.project_id
    WHERE 1=1
  `;
  const poParams: unknown[] = [];
  if (user.roleName === 'Supplier' && user.supplierId) {
    poSql += ' AND po.supplier_id = ?';
    poParams.push(user.supplierId);
  }
  const purchaseOrders = queryAll(poSql, poParams);

  const inventory = queryAll(
    `SELECT i.*, s.code as site_code FROM inventory_items i JOIN sites s ON s.id = i.site_id ORDER BY i.part_number ASC`
  );

  let shipSql = `SELECT sh.*, c.name as customer_name, p.code as project_code FROM shipments sh LEFT JOIN customer_accounts c ON c.id = sh.customer_id LEFT JOIN projects p ON p.id = sh.project_id WHERE 1=1`;
  const shipParams: unknown[] = [];
  if (user.roleName === 'Customer' && user.customerId) {
    shipSql += ' AND sh.customer_id = ?';
    shipParams.push(user.customerId);
  }
  const shipments = queryAll(shipSql, shipParams);

  let fcSql = `SELECT f.*, c.name as customer_name, p.code as project_code FROM forecasts f JOIN customer_accounts c ON c.id = f.customer_id JOIN projects p ON p.id = f.project_id WHERE 1=1`;
  const fcParams: unknown[] = [];
  if (user.roleName === 'Customer' && user.customerId) {
    fcSql += ' AND f.customer_id = ?';
    fcParams.push(user.customerId);
  }
  const forecasts = queryAll(fcSql, fcParams);

  res.json({ suppliers, purchaseOrders, inventory, shipments, forecasts });
});

router.post('/purchase-orders', authenticate, requirePermission('supply_chain'), (req, res) => {
  const { supplier_id, site_id, project_id, part_number, description, qty, total_usd, eta_date } = req.body;
  if (!supplier_id || !site_id || !part_number || !qty) {
    res.status(400).json({ error: 'supplier_id, site_id, part_number, and qty are required' });
    return;
  }
  const id = `po-${crypto.randomUUID().slice(0, 6)}`;
  const poNumber = `PO-2026-${Math.floor(4500 + Math.random() * 500)}`;
  execute(
    `INSERT INTO purchase_orders (id, po_number, supplier_id, site_id, project_id, part_number, description, qty, total_usd, status, eta_date, inspection_status, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Issued', ?, 'Pending', 0)`,
    [id, poNumber, supplier_id, site_id, project_id || null, part_number, description || part_number, Number(qty), Number(total_usd || 10000), eta_date || '2027-01-10']
  );
  res.status(201).json({ id, po_number: poNumber });
});

router.patch('/inventory/:id/adjust', authenticate, requirePermission('inventory'), (req, res) => {
  const { delta } = req.body;
  execute(`UPDATE inventory_items SET available_qty = MAX(0, available_qty + ?), is_demo = 0 WHERE id = ?`, [Number(delta || 0), req.params.id]);
  eventBus.emit({
    id: `evt-${crypto.randomUUID().slice(0, 6)}`,
    type: 'INVENTORY_CHANGE',
    title: `Inventory Adjusted (${delta > 0 ? `+${delta}` : delta})`,
    message: `Inventory item ${req.params.id} updated by ${req.user!.name}`,
    severity: 'info',
    isLive: true,
    payload: { inventoryId: req.params.id, delta },
    timestamp: new Date().toISOString(),
  });
  res.json({ ok: true });
});

router.patch('/shipments/:id/status', authenticate, requirePermission('logistics'), (req, res) => {
  const { status, customs_milestone, exception_note } = req.body;
  execute(
    `UPDATE shipments SET status = ?, customs_milestone = COALESCE(?, customs_milestone), exception_note = ?, is_demo = 0 WHERE id = ?`,
    [status, customs_milestone || null, exception_note || null, req.params.id]
  );
  eventBus.emit({
    id: `evt-${crypto.randomUUID().slice(0, 6)}`,
    type: 'SHIPMENT_UPDATE',
    title: `Shipment Status: ${status}`,
    message: `Shipment ${req.params.id} updated to ${status}`,
    severity: status === 'Customs Hold' || status === 'Exception' ? 'warning' : 'info',
    isLive: true,
    payload: { shipmentId: req.params.id, status },
    timestamp: new Date().toISOString(),
  });
  res.json({ ok: true });
});

export default router;
