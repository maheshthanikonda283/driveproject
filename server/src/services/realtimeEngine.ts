import crypto from 'node:crypto';
import { execute, queryAll, queryOne } from '../db';
import { eventBus, LiveEvent } from '../events/eventBus';
import { processMesProductionUpdate } from './mesEngine';

let tickCounter = 0;

export function triggerRealtimeTelemetryTick(actorName = 'FactoryIQ Auto-Telemetry'): LiveEvent {
  tickCounter = (tickCounter + 1) % 4;
  const now = new Date().toISOString();

  if (tickCounter === 0) {
    // 1. Live MES production line update
    const lines = queryAll<{ id: string; yield_pct: number }>(`SELECT id, yield_pct FROM production_lines`);
    const target = lines[Math.floor(Math.random() * lines.length)] || { id: 'line-aus-1', yield_pct: 98.5 };
    const delta = Math.floor(8 + Math.random() * 28);
    const yieldShift = Number((target.yield_pct + (Math.random() * 1.4 - 0.7)).toFixed(1));
    const clampedYield = Math.max(91.5, Math.min(99.8, yieldShift));

    const res = processMesProductionUpdate({
      lineId: target.id,
      actualOutputDelta: delta,
      yieldPct: clampedYield,
      downtimeDeltaMins: clampedYield < 95 ? 5 : 0,
      actorName,
    });

    return {
      id: `tick-${crypto.randomUUID().slice(0, 6)}`,
      type: 'MES_PRODUCTION_UPDATE',
      title: `MES Live Tick: ${res.code}`,
      message: `+${delta} units (${res.actualOutput}/${res.plannedOutput}) • Yield ${res.yieldPct}% • OEE ${res.oeePct}%`,
      severity: res.yieldPct < 95 ? 'warning' : 'info',
      isLive: true,
      payload: res as unknown as Record<string, unknown>,
      timestamp: now,
    };
  }

  if (tickCounter === 1) {
    // 2. Live SPC Control Chart Sample
    const timeLabel = new Date().toTimeString().slice(0, 5);
    const measured = Number((10.5 + Math.random() * 6.2).toFixed(1));
    const ooc = measured > 15.0 ? 1 : 0;
    const cpk = Number((ooc ? 0.86 : 1.15 + Math.random() * 0.35).toFixed(2));
    const spcId = `spc-${crypto.randomUUID().slice(0, 6)}`;

    execute(
      `INSERT INTO spc_metrics (id, site_id, line_id, parameter_name, sample_time, measured_value, ucl, lcl, nominal, cpk, out_of_control, is_demo)
       VALUES (?, 'site-gdl', 'line-gdl-1', 'SiC Void Area (%)', ?, ?, 15.0, 0.0, 6.0, ?, ?, 0)`,
      [spcId, timeLabel, measured, cpk, ooc]
    );

    if (ooc) {
      const notId = `not-${crypto.randomUUID().slice(0, 6)}`;
      execute(
        `INSERT INTO notifications (id, user_id, role_target, severity, category, title, message, entity_type, entity_id, is_read, created_at)
         VALUES (?, NULL, 'Quality and Compliance', 'critical', 'Live SPC', ?, ?, 'spc', ?, 0, ?)`,
        [notId, `Live SPC Out-of-Control: ${measured}%`, `GDL-INV-02 SiC Void Area exceeded UCL 15.0% (Cpk ${cpk})`, spcId, now]
      );
    }

    const evt: LiveEvent = {
      id: spcId,
      type: 'QUALITY_ALERT',
      title: ooc ? `SPC Out-of-Control: ${measured}%` : `SPC Sample Recorded: ${measured}%`,
      message: `GDL-INV-02 SiC Void Area at ${timeLabel} • Cpk ${cpk} ${ooc ? '(Above UCL 15.0%)' : '(In Control)'}`,
      severity: ooc ? 'critical' : 'info',
      isLive: true,
      siteId: 'site-gdl',
      payload: { spcId, measured, cpk, ooc },
      timestamp: now,
    };
    eventBus.emit(evt);
    return evt;
  }

  if (tickCounter === 2) {
    // 3. Live WMS Inventory Consumption / Replenishment
    const item = queryOne<{ id: string; part_number: string; available_qty: number; min_threshold: number }>(
      `SELECT id, part_number, available_qty, min_threshold FROM inventory_items ORDER BY RANDOM() LIMIT 1`
    );
    const delta = Math.random() > 0.45 ? -15 : 40;
    if (item) {
      const nextQty = Math.max(0, item.available_qty + delta);
      execute(`UPDATE inventory_items SET available_qty = ?, is_demo = 0 WHERE id = ?`, [nextQty, item.id]);
      const low = nextQty < item.min_threshold;
      const evt: LiveEvent = {
        id: `inv-${crypto.randomUUID().slice(0, 6)}`,
        type: 'INVENTORY_CHANGE',
        title: `WMS Stock ${delta > 0 ? 'Replenished' : 'Consumed'}: ${item.part_number}`,
        message: `${delta > 0 ? `+${delta}` : delta} units • Available: ${nextQty} ${low ? '(Below Min Threshold!)' : ''}`,
        severity: low ? 'warning' : 'info',
        isLive: true,
        payload: { inventoryId: item.id, nextQty },
        timestamp: now,
      };
      eventBus.emit(evt);
      return evt;
    }
  }

  // 4. Live Logistics Telemetry
  const ship = queryOne<{ id: string; tracking_number: string; status: string; destination: string }>(
    `SELECT id, tracking_number, status, destination FROM shipments ORDER BY RANDOM() LIMIT 1`
  );
  const evt: LiveEvent = {
    id: `shp-${crypto.randomUUID().slice(0, 6)}`,
    type: 'SHIPMENT_UPDATE',
    title: `Logistics GPS Ping: ${ship?.tracking_number || 'DHL-99482011'}`,
    message: `Status: ${ship?.status || 'In Transit'} • En route to ${ship?.destination || 'Customer Hub'}`,
    severity: ship?.status === 'Customs Hold' ? 'warning' : 'info',
    isLive: true,
    payload: { shipmentId: ship?.id },
    timestamp: now,
  };
  eventBus.emit(evt);
  return evt;
}
