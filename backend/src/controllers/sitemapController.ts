import type { Request, Response } from 'express';
import { getDb } from '../config/database.js';
import logger from '../utils/logger.js';
import { buildSitemapEntries, serializeSitemap,
  type SitemapSettingRow, type SitemapPackageRow, type SitemapTechnicianRow } from '../utils/sitemap.js';

export function handleSitemapXml(_req: Request, res: Response): void {
  try {
    const db = getDb();
    const settings = db.prepare('SELECT key, updated_at FROM system_settings').all() as SitemapSettingRow[];
    const packages = db.prepare(`SELECT id, is_active, image, updated_at FROM service_packages
      WHERE is_active = 1 ORDER BY display_order ASC, id ASC`).all() as SitemapPackageRow[];
    const technicians = db.prepare(`
      SELECT u.id, u.role, u.status, u.is_deleted, u.avatar_url, p.alias,
             u.updated_at AS user_updated_at, p.updated_at AS profile_updated_at,
             (SELECT MAX(post.created_at) FROM technician_posts post WHERE post.technician_id = u.id AND post.is_hidden = 0) AS post_created_at,
             (SELECT MAX(review.created_at) FROM reviews review WHERE review.technician_id = u.id) AS review_created_at,
             (SELECT MAX(COALESCE(o.completed_at, o.updated_at)) FROM orders o WHERE o.technician_id = u.id AND o.status = 'COMPLETED') AS order_completed_at
      FROM users u
      LEFT JOIN technician_profiles p ON p.user_id = u.id
      WHERE u.role = 'TECHNICIAN' AND u.status = 'ACTIVE' AND u.is_deleted = 0
      ORDER BY u.id ASC
    `).all() as SitemapTechnicianRow[];
    const xml = serializeSitemap(buildSitemapEntries(settings, packages, technicians));
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=14400');
    res.send(xml);
  } catch (err) {
    logger.error({ err }, 'Error generating dynamic sitemap.xml');
    res.status(500).type('text/plain').send('Error generating sitemap');
  }
}
