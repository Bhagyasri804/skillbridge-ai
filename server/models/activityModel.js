import crypto from 'crypto';
import db from '../db/connection.js';

export const ActivityModel = {
  log({ actorId = null, actorRole = null, action, entityType = null, entityId = null, details = null }) {
    try {
      const id = crypto.randomUUID();
      const serializedDetails =
        details && typeof details !== 'string' ? JSON.stringify(details) : details;

      db.prepare(`
        INSERT INTO activity_logs (id, actor_id, actor_role, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(id, actorId, actorRole, action, entityType, entityId, serializedDetails);
    } catch (err) {
      // Activity logging must never crash primary user workflows
      console.error('Activity logging error:', err.message);
    }
  },

  getRecent(limit = 25) {
    const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
    return db.prepare(`
      SELECT
        a.id,
        a.actor_id,
        a.actor_role,
        a.action,
        a.entity_type,
        a.entity_id,
        a.details,
        a.created_at,
        u.name AS actor_name,
        u.email AS actor_email
      FROM activity_logs a
      LEFT JOIN users u ON u.id = a.actor_id
      ORDER BY a.created_at DESC
      LIMIT ?
    `).all(safeLimit);
  }
};

export default ActivityModel;
