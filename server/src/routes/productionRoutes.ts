import { Router } from 'express';
import { queryAll } from '../db';
import { authenticate, requirePermission } from '../middleware/auth';
import { processMesProductionUpdate } from '../services/mesEngine';

const router = Router();

router.get('/', authenticate, requirePermission('production:read'), (req, res) => {
  const { siteId } = req.query as { siteId?: string };
  const sites = queryAll(`SELECT * FROM sites ORDER BY code ASC`);
  const lines = queryAll(
    siteId
      ? `SELECT l.*, s.code as site_code, s.name as site_name, p.code as project_code
         FROM production_lines l
         JOIN sites s ON s.id = l.site_id
         LEFT JOIN projects p ON p.id = l.project_id
         WHERE l.site_id = ?`
      : `SELECT l.*, s.code as site_code, s.name as site_name, p.code as project_code
         FROM production_lines l
         JOIN sites s ON s.id = l.site_id
         LEFT JOIN projects p ON p.id = l.project_id`,
    siteId ? [siteId] : []
  );

  const stations = queryAll(
    `SELECT st.*, l.code as line_code, l.site_id
     FROM stations st
     JOIN production_lines l ON l.id = st.line_id`
  );

  const workOrders = queryAll(
    siteId
      ? `SELECT w.*, p.code as project_code, l.code as line_code FROM work_orders w JOIN projects p ON p.id = w.project_id JOIN production_lines l ON l.id = w.line_id WHERE w.site_id = ?`
      : `SELECT w.*, p.code as project_code, l.code as line_code FROM work_orders w JOIN projects p ON p.id = w.project_id JOIN production_lines l ON l.id = w.line_id`,
    siteId ? [siteId] : []
  );

  res.json({ sites, lines, stations, workOrders });
});

// Live MES telemetry ingestion endpoint
router.post('/mes-event', authenticate, requirePermission('production'), (req, res) => {
  try {
    const { lineId, actualOutputDelta, yieldPct, reworkPct, downtimeDeltaMins } = req.body;
    const result = processMesProductionUpdate({
      lineId,
      actualOutputDelta: Number(actualOutputDelta ?? 25),
      yieldPct: Number(yieldPct ?? 98.2),
      reworkPct: reworkPct !== undefined ? Number(reworkPct) : undefined,
      downtimeDeltaMins: downtimeDeltaMins !== undefined ? Number(downtimeDeltaMins) : 0,
      actorName: req.user!.name,
    });
    res.json({ ok: true, result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

export default router;
