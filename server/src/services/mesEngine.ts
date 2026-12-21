import crypto from 'node:crypto';
import { execute, queryOne } from '../db';
import { eventBus } from '../events/eventBus';

export interface MesReportInput {
  lineId: string;
  actualOutputDelta: number;
  yieldPct: number;
  reworkPct?: number;
  downtimeDeltaMins?: number;
  actorName?: string;
}

export function processMesProductionUpdate(input: MesReportInput) {
  const line = queryOne<{
    id: string;
    site_id: string;
    code: string;
    name: string;
    project_id: string | null;
    planned_output: number;
    actual_output: number;
    yield_pct: number;
    rework_pct: number;
    downtime_mins: number;
    oee_pct: number;
  }>('SELECT * FROM production_lines WHERE id = ?', [input.lineId]);

  if (!line) {
    throw new Error(`Production line ${input.lineId} not found`);
  }

  const now = new Date().toISOString();
  const newActual = Math.max(0, line.actual_output + input.actualOutputDelta);
  const newDowntime = Math.max(0, line.downtime_mins + (input.downtimeDeltaMins ?? 0));
  const achievementPct = line.planned_output > 0 ? Math.min(115, (newActual / line.planned_output) * 100) : 100;
  const newOee = Number(Math.max(40, Math.min(99.5, (achievementPct * 0.45 + input.yieldPct * 0.55))).toFixed(1));
  const newRework = input.reworkPct ?? Number(Math.max(0.2, 100 - input.yieldPct - 0.5).toFixed(1));

  // 1. Update production line with live MES data (is_demo = 0 marks live connected event)
  execute(
    `UPDATE production_lines
     SET actual_output = ?, yield_pct = ?, rework_pct = ?, downtime_mins = ?, oee_pct = ?, updated_at = ?, is_demo = 0
     WHERE id = ?`,
    [newActual, input.yieldPct, newRework, newDowntime, newOee, now, line.id]
  );

  // 2. Update linked work order if active
  execute(
    `UPDATE work_orders
     SET completed_qty = MIN(planned_qty, completed_qty + ?), is_demo = 0
     WHERE line_id = ? AND status = 'In Progress'`,
    [Math.max(0, input.actualOutputDelta), line.id]
  );

  // 3. Recalculate project delivery risk where applicable
  let updatedProject: { id: string; code: string; customer_id: string; health: string } | undefined;
  if (line.project_id) {
    const proj = queryOne<{ id: string; code: string; customer_id: string; health: string; planned_progress: number; actual_progress: number }>(
      'SELECT id, code, customer_id, health, planned_progress, actual_progress FROM projects WHERE id = ?',
      [line.project_id]
    );
    if (proj) {
      let nextHealth = proj.health;
      let delayReason: string | null = null;
      if (input.yieldPct < 94.0 || achievementPct < 75) {
        nextHealth = 'Red';
        delayReason = `Live MES threshold breach on ${line.code}: Yield ${input.yieldPct}%, Achievement ${achievementPct.toFixed(1)}%`;
      } else if (input.yieldPct < 97.0 || achievementPct < 88) {
        nextHealth = 'Yellow';
        delayReason = `MES monitoring watch on ${line.code}: Yield ${input.yieldPct}%`;
      } else {
        nextHealth = 'Green';
      }

      if (nextHealth !== proj.health || delayReason) {
        execute(
          `UPDATE projects SET health = ?, delay_reason = COALESCE(?, delay_reason), is_demo = 0 WHERE id = ?`,
          [nextHealth, delayReason, proj.id]
        );
      }
      updatedProject = { id: proj.id, code: proj.code, customer_id: proj.customer_id, health: nextHealth };
    }
  }

  // 4. Notify authorized managers if critical threshold reached
  const isCritical = input.yieldPct < 95.0 || (input.downtimeDeltaMins ?? 0) >= 15;
  if (isCritical) {
    const notifId = `not-${crypto.randomUUID().slice(0, 8)}`;
    const title = `Live MES Alert: ${line.code} Yield ${input.yieldPct}%`;
    const msg = `${line.name} reported ${newActual}/${line.planned_output} units with ${input.yieldPct}% yield and ${newDowntime}m downtime.`;
    execute(
      `INSERT INTO notifications (id, user_id, role_target, severity, category, title, message, entity_type, entity_id, is_read, created_at)
       VALUES (?, NULL, 'Manufacturing Operations', 'critical', 'Live MES', ?, ?, 'production_line', ?, 0, ?)`,
      [notifId, title, msg, line.id, now]
    );

    eventBus.emit({
      id: notifId,
      type: 'NOTIFICATION',
      title,
      message: msg,
      severity: 'critical',
      isLive: true,
      siteId: line.site_id,
      customerId: updatedProject?.customer_id ?? null,
      payload: { lineId: line.id, yieldPct: input.yieldPct, oeePct: newOee },
      timestamp: now,
    });
  }

  // 5. Log activity & emit live MES event
  const actId = `act-${crypto.randomUUID().slice(0, 8)}`;
  execute(
    `INSERT INTO activity_history (id, actor_name, actor_role, action, entity_type, entity_id, details, is_live, created_at)
     VALUES (?, ?, 'MES Edge Connector', 'MES_OUTPUT_SYNC', 'production_line', ?, ?, 1, ?)`,
    [
      actId,
      input.actorName || 'FactoryIQ MES Edge',
      line.id,
      `${line.code} updated: ${newActual}/${line.planned_output} units, Yield ${input.yieldPct}%, OEE ${newOee}%`,
      now,
    ]
  );

  eventBus.emit({
    id: actId,
    type: 'MES_PRODUCTION_UPDATE',
    title: `MES Live Update: ${line.code}`,
    message: `Output ${newActual}/${line.planned_output} (${achievementPct.toFixed(1)}%) • Yield ${input.yieldPct}% • OEE ${newOee}%`,
    severity: isCritical ? 'warning' : 'info',
    isLive: true,
    siteId: line.site_id,
    customerId: updatedProject?.customer_id ?? null,
    payload: {
      lineId: line.id,
      actualOutput: newActual,
      plannedOutput: line.planned_output,
      achievementPct: Number(achievementPct.toFixed(1)),
      yieldPct: input.yieldPct,
      oeePct: newOee,
      projectUpdate: updatedProject ?? null,
    },
    timestamp: now,
  });

  return {
    lineId: line.id,
    code: line.code,
    actualOutput: newActual,
    plannedOutput: line.planned_output,
    achievementPct: Number(achievementPct.toFixed(1)),
    yieldPct: input.yieldPct,
    oeePct: newOee,
    updatedProject,
  };
}
