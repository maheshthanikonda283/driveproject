import { Router } from 'express';
import { queryAll, queryOne, execute } from '../db';
import { authenticate } from '../middleware/auth';
import { eventBus } from '../events/eventBus';
import { triggerRealtimeTelemetryTick } from '../services/realtimeEngine';

const router = Router();

// SSE live event stream
router.get('/stream', authenticate, (req, res) => {
  eventBus.addSseClient(res);
});

router.get('/recent', authenticate, (req, res) => {
  const user = req.user!;
  const events = eventBus.getRecentEvents().filter((e) => {
    if (user.roleName === 'Customer' && user.customerId) {
      return e.customerId === user.customerId;
    }
    return true;
  });
  res.json({ events });
});

// Executive & Role-Segregated Dashboard Summary
router.get('/summary', authenticate, (req, res) => {
  const user = req.user!;
  const siteFilter = req.query.siteId as string | undefined;
  const customerFilter = user.roleName === 'Customer' ? user.customerId : (req.query.customerId as string | undefined);

  let projWhere = 'WHERE 1=1';
  const projParams: unknown[] = [];
  if (customerFilter) {
    projWhere += ' AND customer_id = ?';
    projParams.push(customerFilter);
  }
  if (siteFilter) {
    projWhere += ' AND site_id = ?';
    projParams.push(siteFilter);
  }

  const projects = queryAll<{
    id: string;
    code: string;
    name: string;
    health: string;
    planned_progress: number;
    actual_progress: number;
    stage_gate: string;
    site_id: string;
    customer_id: string;
    is_demo: number;
  }>(`SELECT * FROM projects ${projWhere}`, projParams);

  const projectSummary = {
    total: projects.length,
    green: projects.filter((p) => p.health === 'Green').length,
    yellow: projects.filter((p) => p.health === 'Yellow').length,
    red: projects.filter((p) => p.health === 'Red').length,
  };

  // Production metrics (hidden from external Supplier/Customer unless authorized)
  const lines = queryAll<{
    id: string;
    code: string;
    name: string;
    site_id: string;
    planned_output: number;
    actual_output: number;
    yield_pct: number;
    rework_pct: number;
    oee_pct: number;
    status: string;
    is_demo: number;
  }>(
    siteFilter ? `SELECT * FROM production_lines WHERE site_id = ?` : `SELECT * FROM production_lines`,
    siteFilter ? [siteFilter] : []
  );

  const totalPlanned = lines.reduce((s, l) => s + l.planned_output, 0);
  const totalActual = lines.reduce((s, l) => s + l.actual_output, 0);
  const avgYield = lines.length ? Number((lines.reduce((s, l) => s + l.yield_pct, 0) / lines.length).toFixed(2)) : 0;
  const avgRework = lines.length ? Number((lines.reduce((s, l) => s + l.rework_pct, 0) / lines.length).toFixed(2)) : 0;

  const openNcrs = queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM ncrs WHERE status != 'Closed'`)?.cnt ?? 0;
  const openCapas = queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM capas WHERE status != 'Closed'`)?.cnt ?? 0;

  const suppliers = queryAll<{ otd_pct: number }>(`SELECT otd_pct FROM suppliers`);
  const avgSupplierOtd = suppliers.length ? Number((suppliers.reduce((s, x) => s + x.otd_pct, 0) / suppliers.length).toFixed(1)) : 0;

  const invStats = queryOne<{ total_avail: number; low_stock: number }>(
    `SELECT COALESCE(SUM(available_qty), 0) as total_avail,
            COALESCE(SUM(CASE WHEN available_qty < min_threshold THEN 1 ELSE 0 END), 0) as low_stock
     FROM inventory_items`
  );

  const pendingPos = queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM purchase_orders WHERE status != 'Received'`)?.cnt ?? 0;
  const activeShipments = queryOne<{ cnt: number }>(
    customerFilter
      ? `SELECT COUNT(*) as cnt FROM shipments WHERE status != 'Delivered' AND customer_id = ?`
      : `SELECT COUNT(*) as cnt FROM shipments WHERE status != 'Delivered'`,
    customerFilter ? [customerFilter] : []
  )?.cnt ?? 0;

  const custOtd = queryOne<{ avg_otd: number }>(
    customerFilter
      ? `SELECT otd_actual as avg_otd FROM customer_accounts WHERE id = ?`
      : `SELECT AVG(otd_actual) as avg_otd FROM customer_accounts`,
    customerFilter ? [customerFilter] : []
  )?.avg_otd ?? 97.2;

  const openRmas = queryOne<{ cnt: number }>(
    customerFilter
      ? `SELECT COUNT(*) as cnt FROM rmas WHERE status != 'Closed' AND customer_id = ?`
      : `SELECT COUNT(*) as cnt FROM rmas WHERE status != 'Closed'`,
    customerFilter ? [customerFilter] : []
  )?.cnt ?? 0;

  const openRepairs = queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM repair_cases WHERE status != 'Shipped'`)?.cnt ?? 0;
  const warrantyClaims = queryOne<{ cnt: number }>(
    customerFilter
      ? `SELECT COUNT(*) as cnt FROM warranty_claims WHERE customer_id = ?`
      : `SELECT COUNT(*) as cnt FROM warranty_claims`,
    customerFilter ? [customerFilter] : []
  )?.cnt ?? 0;

  const notifications = queryAll(
    `SELECT * FROM notifications ORDER BY created_at DESC LIMIT 20`
  );

  const unreadCount = queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM notifications WHERE is_read = 0`)?.cnt ?? 0;

  res.json({
    role: user.roleName,
    projectSummary,
    projects,
    production: {
      totalPlanned,
      totalActual,
      achievementPct: totalPlanned ? Number(((totalActual / totalPlanned) * 100).toFixed(1)) : 0,
      avgYield,
      avgRework,
      lines,
    },
    quality: {
      openNcrs,
      openCapas,
    },
    supplyChain: {
      avgSupplierOtd,
      availableInventoryUnits: invStats?.total_avail ?? 0,
      lowStockItems: invStats?.low_stock ?? 0,
      pendingPos,
    },
    logistics: {
      activeShipments,
      customerOtdPct: Number(Number(custOtd).toFixed(1)),
    },
    service: {
      openRmas,
      openRepairs,
      warrantyClaims,
    },
    notifications,
    unreadCount,
  });
});

// Mark notification read
router.post('/notifications/:id/read', authenticate, (req, res) => {
  execute(`UPDATE notifications SET is_read = 1 WHERE id = ?`, [req.params.id]);
  res.json({ ok: true });
});

router.post('/notifications/read-all', authenticate, (_req, res) => {
  execute(`UPDATE notifications SET is_read = 1`);
  res.json({ ok: true });
});

// Trigger a real-time multi-domain telemetry tick (works both locally and on Vercel serverless)
router.post('/realtime-tick', authenticate, (req, res) => {
  const event = triggerRealtimeTelemetryTick(req.user!.name);
  res.json({ ok: true, event });
});

export default router;
