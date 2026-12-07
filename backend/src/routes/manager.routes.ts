import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/auth.js';
import { getAuthUser } from '../middleware/auth.js';
import { ensureTechnicianAlias } from '../repositories/userRepository.js';
import { getDb } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import type { OrderRow } from '../models/index.js';
import { listSettlements, createSettlement, updateSettlementPayoutStatus, getTeamBalance, getRunBalance, settleOrderLedger } from '../services/financeService.js';
import { getSystemSettings, setSetting } from '../services/settingsService.js';
import { getAvailableTechnicians } from '../services/calendarService.js';
import { testTelegramConnection, detectTelegramChatId, notifyOrderAssigned, notifyOrderCancelled, notifyOrderCompleted } from '../services/telegramService.js';
import { sendOrderNotification } from '../services/notificationService.js';
import { logStatusChange } from '../repositories/orderRepository.js';
import { writeAuditLog, queryAuditLogs } from '../services/auditService.js';
import logger from '../utils/logger.js';
import { supersedePendingOrderChangeRequests } from '../services/orderChangeService.js';
import { telegramRateLimiter } from '../middleware/rateLimit.js';
import config from '../config/index.js';
import { imageUpload, publicFilePath } from '../utils/upload.js';

const router = Router();

// Manager: GET /analytics?days=7|14|30 (comprehensive financial & operational analytics)
router.get('/analytics', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const db = getDb();
    const days = Math.min(Math.max(Number(req.query.days) || 14, 7), 90);
    const teamFundBalance = getTeamBalance();

    const revRow = db.prepare(`
      SELECT 
        COALESCE(SUM(CASE WHEN status IN ('COMPLETED', 'COMPLETED_UNPAID') AND payment_status = 'PAID' THEN final_amount ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN status IN ('COMPLETED', 'COMPLETED_UNPAID') THEN final_amount ELSE 0 END), 0) AS completed_service_revenue,
        COALESCE(SUM(CASE WHEN status IN ('COMPLETED', 'COMPLETED_UNPAID') AND payment_status = 'UNPAID' THEN final_amount ELSE 0 END), 0) AS completed_unpaid_revenue,
        COUNT(*) AS total_orders,
        COUNT(CASE WHEN status IN ('COMPLETED', 'COMPLETED_UNPAID') THEN 1 END) AS completed_orders,
        COUNT(CASE WHEN status = 'PENDING' THEN 1 END) AS pending_orders,
        COUNT(CASE WHEN status IN ('CONFIRMED', 'IN_PROGRESS') THEN 1 END) AS in_progress_orders,
        COUNT(CASE WHEN status = 'CANCELLED' THEN 1 END) AS cancelled_orders
      FROM orders
    `).get() as any;

    const techShareRow = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) AS total_tech_share
      FROM financial_transactions
      WHERE type IN ('TECHNICIAN_SHARE', 'EXTEND_FEE') AND direction = 'IN'
        AND NOT EXISTS (
          SELECT 1 FROM orders o
          WHERE o.id = financial_transactions.order_id
            AND o.status IN ('COMPLETED', 'COMPLETED_UNPAID')
            AND o.payment_status = 'UNPAID'
        )
    `).get() as any;

    const technicians = db.prepare(`
      SELECT id, name, avatar_url, email
      FROM users
      WHERE role = 'TECHNICIAN' AND is_deleted = 0
    `).all() as any[];

    let pendingSettlementsTotal = 0;
    const techLeaderboard = technicians.map((tech) => {
      const balance = getRunBalance(tech.id);
      if (balance > 0) pendingSettlementsTotal += balance;

      const stats = db.prepare(`
        SELECT 
          COUNT(*) AS total_jobs,
          COUNT(CASE WHEN status IN ('COMPLETED', 'COMPLETED_UNPAID') THEN 1 END) AS completed_jobs,
          COALESCE(SUM(CASE WHEN status IN ('COMPLETED', 'COMPLETED_UNPAID') AND payment_status = 'PAID' THEN final_amount ELSE 0 END), 0) AS generated_revenue
        FROM orders
        WHERE technician_id = ?
      `).get(tech.id) as any;

      const ratingRow = db.prepare(`
        SELECT COALESCE(AVG(rating), 5.0) AS avg_rating, COUNT(*) AS review_count
        FROM reviews
        WHERE technician_id = ?
      `).get(tech.id) as any;

      return {
        id: tech.id,
        name: tech.name,
        email: tech.email,
        avatar_url: tech.avatar_url,
        current_balance: balance,
        completed_jobs: stats.completed_jobs || 0,
        generated_revenue: stats.generated_revenue || 0,
        avg_rating: Math.round((ratingRow.avg_rating || 5.0) * 10) / 10,
        review_count: ratingRow.review_count || 0,
      };
    }).sort((a, b) => b.completed_jobs - a.completed_jobs || b.generated_revenue - a.generated_revenue);

    const dateSeries: Array<{ date: string; revenue: number; order_count: number; team_share: number; tech_share: number }> = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000);
      const dateStr = d.toISOString().slice(0, 10);
      const row = db.prepare(`
        SELECT 
          COALESCE(SUM(final_amount), 0) AS revenue,
          COALESCE(SUM(extend_fee), 0) AS extend_fee,
          COUNT(*) AS order_count
        FROM orders
        WHERE (
          DATE(completed_at, '+7 hours') = ? 
          OR (completed_at IS NULL AND scheduled_date = ?)
        ) AND status IN ('COMPLETED', 'COMPLETED_UNPAID') AND payment_status = 'PAID'
      `).get(dateStr, dateStr) as any;

      const rev = Number(row?.revenue || 0);
      const ext = Number(row?.extend_fee || 0);
      const base = Math.max(0, rev - ext);
      const teamShare = Math.round(base * 0.3);
      const techShare = (base - teamShare) + ext;
      dateSeries.push({
        date: dateStr,
        revenue: rev,
        order_count: Number(row?.order_count || 0),
        team_share: teamShare,
        tech_share: techShare,
      });
    }

    const packageStats = db.prepare(`
      SELECT 
        p.id,
        p.name,
        p.price,
        COUNT(CASE WHEN o.status IN ('COMPLETED', 'COMPLETED_UNPAID') AND o.payment_status = 'PAID' THEN 1 END) AS order_count,
        COALESCE(SUM(CASE WHEN o.status IN ('COMPLETED', 'COMPLETED_UNPAID') AND o.payment_status = 'PAID' THEN o.final_amount ELSE 0 END), 0) AS total_revenue
      FROM service_packages p
      LEFT JOIN orders o ON o.package_id = p.id
      GROUP BY p.id
      ORDER BY total_revenue DESC
    `).all() as any[];

    res.json({
      data: {
        summary: {
          total_revenue: revRow.total_revenue || 0,
          completed_service_revenue: revRow.completed_service_revenue || 0,
          completed_unpaid_revenue: revRow.completed_unpaid_revenue || 0,
          team_fund_balance: teamFundBalance,
          total_technician_share: techShareRow.total_tech_share || 0,
          pending_settlements_total: pendingSettlementsTotal,
          total_orders: revRow.total_orders || 0,
          completed_orders: revRow.completed_orders || 0,
          pending_orders: revRow.pending_orders || 0,
          in_progress_orders: revRow.in_progress_orders || 0,
          cancelled_orders: revRow.cancelled_orders || 0,
        },
        revenue_by_date: dateSeries,
        package_stats: packageStats,
        top_technicians: techLeaderboard,
      },
    });
  } catch (err) { next(err); }
});

// Manager: GET /orders?status=...&technician_id=...&from=...&to=...
router.get('/orders', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    let where = `WHERE 1=1`;
    const params: (string | number)[] = [];
    if (req.query.status) { where += ` AND o.status = ?`; params.push(String(req.query.status)); }
    if (req.query.technician_id) { where += ` AND o.technician_id = ?`; params.push(Number(req.query.technician_id)); }
    if (req.query.from) { where += ` AND o.scheduled_date >= ?`; params.push(String(req.query.from)); }
    if (req.query.to) { where += ` AND o.scheduled_date <= ?`; params.push(String(req.query.to)); }
    const sql = `SELECT o.*, c.name AS customer_name, t.name AS technician_name, p.name AS package_name
                 FROM orders o
                 JOIN users c ON c.id = o.customer_id
                 LEFT JOIN users t ON t.id = o.technician_id
                 JOIN service_packages p ON p.id = o.package_id
                 ${where}
                 ORDER BY o.scheduled_date DESC, o.scheduled_start DESC
                 LIMIT 200`;
    const orders = getDb().prepare(sql).all(...params) as (OrderRow & { customer_name: string; technician_name: string | null; package_name: string })[];
    res.json({ data: orders });
  } catch (err) { next(err); }
});

router.patch('/orders/:id/payment', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId)) throw new AppError('VALIDATION_ERROR', 'Mã đơn không hợp lệ.', 400);
    if (req.body.payment_status !== 'PAID') {
      throw new AppError('VALIDATION_ERROR', 'Chỉ xác nhận đã thu tiền qua thao tác này.', 400);
    }

    const note = String(req.body.note ?? '').trim();
    if (!note) throw new AppError('VALIDATION_ERROR', 'Vui lòng ghi chú xác nhận thu tiền.', 400);

    const db = getDb();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as OrderRow | undefined;
    if (!order) throw new AppError('NOT_FOUND', 'Không tìm thấy đơn hàng.', 404);
    if (!['COMPLETED', 'COMPLETED_UNPAID'].includes(order.status) || order.payment_status !== 'UNPAID') {
      throw new AppError('CONFLICT', 'Chỉ xác nhận thu tiền cho đơn đã hoàn thành và đang ở trạng thái chưa thu.', 409);
    }

    const manager = getAuthUser(req);
    const nextStatus = order.status === 'COMPLETED_UNPAID' ? 'COMPLETED' : order.status;
    db.transaction(() => {
      db.prepare(`
        UPDATE orders
        SET status = ?,
            completion_result = CASE WHEN status = 'COMPLETED_UNPAID' THEN 'SUCCESS' ELSE completion_result END,
            payment_status = 'PAID',
            unpaid_reason = NULL,
            completed_at = COALESCE(completed_at, datetime('now')),
            updated_at = datetime('now')
        WHERE id = ?
      `).run(nextStatus, orderId);
      logStatusChange(orderId, order.status, nextStatus, manager?.id ?? null, `Quản lý xác nhận đã thu tiền — ${note}`);

      const updatedOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as OrderRow;
      settleOrderLedger(updatedOrder, manager?.id ?? 0);
    })();

    writeAuditLog({
      actorId: manager?.id,
      actorEmail: manager?.email,
      action: 'MANAGER_CONFIRM_ORDER_PAYMENT',
      targetType: 'ORDER',
      targetId: orderId,
      ip: req.ip,
      metadata: { order_code: order.code, previous_status: order.status, next_status: nextStatus, previous_payment_status: order.payment_status, note },
    });

    notifyOrderCompleted(orderId, { paymentUpdate: true, note }).catch((err) => {
      logger.error({ err: err?.message, orderId }, 'Telegram notifyOrderCompleted payment update error');
    });

    res.json({ data: db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId), message: 'Đã cập nhật trạng thái thanh toán.' });
  } catch (err) { next(err); }
});

// Manager: GET /technicians
router.get('/technicians', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const techs = getDb()
      .prepare(`SELECT u.id, u.name, u.email, u.phone, u.avatar_url, u.status, u.created_at,
                       tp.alias, tp.generation_tag_id, gt.name AS generation_tag_name,
                       tp.extra_enabled, tp.posts_enabled, tp.post_effects_enabled,
                       tp.post_max_images, tp.post_cooldown_minutes
                FROM users u
                LEFT JOIN technician_profiles tp ON tp.user_id = u.id
                LEFT JOIN technician_generation_tags gt ON gt.id = tp.generation_tag_id
               WHERE u.role = 'TECHNICIAN'
               ORDER BY u.name ASC`)
      .all() as Array<{
        id: number; name: string; email: string; phone: string; avatar_url: string | null;
        status: string; created_at: string; alias: string | null; generation_tag_id: number | null;
        generation_tag_name: string | null; extra_enabled: number; posts_enabled: number;
        post_effects_enabled: number; post_max_images: number; post_cooldown_minutes: number;
      }>;
    for (const tech of techs) {
      tech.alias = ensureTechnicianAlias(tech.id, tech.name);
    }
    res.json({ data: techs });
  } catch (err) { next(err); }
});

router.get('/generation-tags', authenticate, requireRole('MANAGER', 'ADMIN'), (_req, res, next) => {
  try {
    const tags = getDb().prepare('SELECT id, name FROM technician_generation_tags ORDER BY name COLLATE NOCASE').all();
    res.json({ data: tags });
  } catch (error) { next(error); }
});

router.post('/generation-tags', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 1 || name.length > 32) {
      throw new AppError('VALIDATION_ERROR', 'Tên thẻ thế hệ phải có từ 1 đến 32 ký tự.', 400);
    }
    const db = getDb();
    if (db.prepare('SELECT id FROM technician_generation_tags WHERE name = ? COLLATE NOCASE').get(name)) {
      throw new AppError('CONFLICT', 'Tên thẻ thế hệ đã tồn tại.', 409);
    }
    const result = db.prepare('INSERT INTO technician_generation_tags (name) VALUES (?)').run(name);
    const actor = getAuthUser(req)!;
    writeAuditLog({
      actorId: actor.id, actorEmail: actor.email, action: 'TECHNICIAN_GENERATION_TAG_CREATE',
      targetType: 'TECHNICIAN_GENERATION_TAG', targetId: Number(result.lastInsertRowid), ip: req.ip,
      metadata: { name },
    });
    res.status(201).json({ data: { id: Number(result.lastInsertRowid), name } });
  } catch (error) { next(error); }
});

router.patch('/generation-tags/:id', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!Number.isInteger(id) || id < 1 || name.length < 1 || name.length > 32) {
      throw new AppError('VALIDATION_ERROR', 'Tên thẻ thế hệ phải có từ 1 đến 32 ký tự.', 400);
    }
    const db = getDb();
    if (db.prepare('SELECT id FROM technician_generation_tags WHERE name = ? COLLATE NOCASE AND id != ?').get(name, id)) {
      throw new AppError('CONFLICT', 'Tên thẻ thế hệ đã tồn tại.', 409);
    }
    const result = db.prepare('UPDATE technician_generation_tags SET name = ? WHERE id = ?').run(name, id);
    if (!result.changes) throw new AppError('NOT_FOUND', 'Không tìm thấy thẻ thế hệ.', 404);
    const actor = getAuthUser(req)!;
    writeAuditLog({
      actorId: actor.id, actorEmail: actor.email, action: 'TECHNICIAN_GENERATION_TAG_UPDATE',
      targetType: 'TECHNICIAN_GENERATION_TAG', targetId: id, ip: req.ip, metadata: { name },
    });
    res.json({ data: { id, name } });
  } catch (error) { next(error); }
});

router.delete('/generation-tags/:id', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new AppError('VALIDATION_ERROR', 'Thẻ thế hệ không hợp lệ.', 400);
    const result = getDb().prepare('DELETE FROM technician_generation_tags WHERE id = ?').run(id);
    if (!result.changes) throw new AppError('NOT_FOUND', 'Không tìm thấy thẻ thế hệ.', 404);
    const actor = getAuthUser(req)!;
    writeAuditLog({
      actorId: actor.id, actorEmail: actor.email, action: 'TECHNICIAN_GENERATION_TAG_DELETE',
      targetType: 'TECHNICIAN_GENERATION_TAG', targetId: id, ip: req.ip,
    });
    res.json({ message: 'Đã xóa thẻ thế hệ.' });
  } catch (error) { next(error); }
});

router.patch('/technicians/:id/community', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const technicianId = Number(req.params.id);
    const { generation_tag_id, extra_enabled, posts_enabled, post_effects_enabled, post_max_images, post_cooldown_minutes } = req.body;
    if (!Number.isInteger(technicianId) || technicianId < 1) {
      throw new AppError('VALIDATION_ERROR', 'Kỹ thuật viên không hợp lệ.', 400);
    }
    const db = getDb();
    const technician = db.prepare(`
      SELECT id FROM users WHERE id = ? AND role = 'TECHNICIAN' AND is_deleted = 0
    `).get(technicianId);
    if (!technician) throw new AppError('NOT_FOUND', 'Không tìm thấy kỹ thuật viên.', 404);

    const tagId = generation_tag_id === null || generation_tag_id === '' ? null : Number(generation_tag_id);
    if (tagId !== null) {
      if (!Number.isInteger(tagId) || tagId < 1 || !db.prepare('SELECT id FROM technician_generation_tags WHERE id = ?').get(tagId)) {
        throw new AppError('VALIDATION_ERROR', 'Thẻ thế hệ không hợp lệ.', 400);
      }
    }
    const extraEnabled = extra_enabled === true || extra_enabled === 1;
    const postsEnabled = posts_enabled === true || posts_enabled === 1;
    const effectsEnabled = post_effects_enabled === true || post_effects_enabled === 1;
    const maxImages = Number(post_max_images);
    const cooldownMinutes = Number(post_cooldown_minutes);
    const maxAllowed = extraEnabled ? 10 : 1;
    const minCooldown = extraEnabled ? 5 : 30;
    if (!Number.isInteger(maxImages) || maxImages < 1 || maxImages > maxAllowed) {
      throw new AppError('VALIDATION_ERROR', `Số ảnh mỗi bài phải từ 1 đến ${maxAllowed}.`, 400);
    }
    if (!Number.isInteger(cooldownMinutes) || cooldownMinutes < minCooldown || cooldownMinutes > 10080) {
      throw new AppError('VALIDATION_ERROR', `Thời gian chờ phải từ ${minCooldown} đến 10080 phút.`, 400);
    }
    const result = db.prepare(`
      UPDATE technician_profiles
      SET generation_tag_id = ?, extra_enabled = ?, posts_enabled = ?, post_effects_enabled = ?,
          post_max_images = ?, post_cooldown_minutes = ?,
          display_name_style = CASE WHEN ? = 0 THEN 'classic' ELSE display_name_style END,
          updated_at = datetime('now')
      WHERE user_id = ?
    `).run(tagId, Number(extraEnabled), Number(postsEnabled), Number(effectsEnabled), maxImages, cooldownMinutes, Number(extraEnabled), technicianId);
    if (!result.changes) throw new AppError('NOT_FOUND', 'Không tìm thấy hồ sơ kỹ thuật viên.', 404);
    const actor = getAuthUser(req)!;
    writeAuditLog({
      actorId: actor.id, actorEmail: actor.email, action: 'TECHNICIAN_COMMUNITY_SETTINGS_UPDATE',
      targetType: 'USER', targetId: technicianId, ip: req.ip,
      metadata: { generation_tag_id: tagId, extra_enabled: extraEnabled, posts_enabled: postsEnabled,
        post_effects_enabled: effectsEnabled, post_max_images: maxImages, post_cooldown_minutes: cooldownMinutes },
    });
    res.json({ message: 'Đã cập nhật cấu hình cộng đồng của kỹ thuật viên.' });
  } catch (error) { next(error); }
});

router.get('/technician-posts', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const db = getDb();
    const posts = db.prepare(`
      SELECT p.id, p.technician_id, p.title, p.description, p.effect, p.title_color, p.title_animation,
             p.title_font_family, p.title_outline_color, p.title_outline_width,
             p.title_brightness, p.title_soft_shadow, p.title_typing, p.title_glow_blur,
             p.is_hidden, p.created_at,
             u.name AS technician_name, tp.alias
      FROM technician_posts p
      JOIN users u ON u.id = p.technician_id
      LEFT JOIN technician_profiles tp ON tp.user_id = u.id
      ORDER BY p.created_at DESC
      LIMIT 100
    `).all() as Array<{
      id: number; technician_id: number; title: string; description: string | null;
      effect: string; title_color: string | null; title_animation: string;
      title_font_family: string; title_outline_color: string; title_outline_width: number;
      title_brightness: number; title_soft_shadow: number; title_typing: number; title_glow_blur: number;
      is_hidden: number; created_at: string; technician_name: string; alias: string | null;
    }>;
    const getImages = db.prepare('SELECT image_path FROM technician_post_images WHERE post_id = ? ORDER BY display_order, id');
    res.json({ data: posts.map((post) => ({
      ...post,
      images: (getImages.all(post.id) as Array<{ image_path: string }>).map((image) => image.image_path),
    })) });
  } catch (error) { next(error); }
});

router.patch('/technician-posts/:id/visibility', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const isHidden = req.body.is_hidden === true || req.body.is_hidden === 1;
    const db = getDb();
    db.transaction(() => {
      const post = db.prepare('SELECT technician_id FROM technician_posts WHERE id = ?').get(id) as { technician_id: number } | undefined;
      if (!post) throw new AppError('NOT_FOUND', 'Không tìm thấy bài đăng.', 404);
      db.prepare('UPDATE technician_posts SET is_hidden = ? WHERE id = ?').run(Number(isHidden), id);
      db.prepare('UPDATE technician_profiles SET updated_at = datetime(\'now\') WHERE user_id = ?').run(post.technician_id);
    })();
    const actor = getAuthUser(req)!;
    writeAuditLog({
      actorId: actor.id, actorEmail: actor.email, action: isHidden ? 'TECHNICIAN_POST_HIDE' : 'TECHNICIAN_POST_PUBLISH',
      targetType: 'TECHNICIAN_POST', targetId: id, ip: req.ip,
    });
    res.json({ message: isHidden ? 'Đã ẩn bài đăng.' : 'Đã hiện bài đăng.' });
  } catch (error) { next(error); }
});

router.delete('/technician-posts/:id', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const db = getDb();
    const images = db.transaction(() => {
      const post = db.prepare('SELECT technician_id FROM technician_posts WHERE id = ?').get(id) as { technician_id: number } | undefined;
      if (!post) throw new AppError('NOT_FOUND', 'Không tìm thấy bài đăng.', 404);
      const postImages = db.prepare('SELECT image_path FROM technician_post_images WHERE post_id = ?')
        .all(id) as Array<{ image_path: string }>;
      db.prepare('DELETE FROM technician_posts WHERE id = ?').run(id);
      db.prepare('UPDATE technician_profiles SET updated_at = datetime(\'now\') WHERE user_id = ?').run(post.technician_id);
      return postImages;
    })();
    for (const image of images) {
      const filePath = path.join(config.uploadDir, path.basename(image.image_path));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    const actor = getAuthUser(req)!;
    writeAuditLog({
      actorId: actor.id, actorEmail: actor.email, action: 'TECHNICIAN_POST_DELETE',
      targetType: 'TECHNICIAN_POST', targetId: id, ip: req.ip,
    });
    res.json({ message: 'Đã xóa bài đăng.' });
  } catch (error) { next(error); }
});

// Manager: Upload package cover image
router.post('/packages/upload-image', authenticate, requireRole('MANAGER', 'ADMIN'), imageUpload.single('image'), (req, res, next) => {
  try {
    if (!req.file) throw new AppError('VALIDATION_ERROR', 'Vui lòng chọn ảnh cần tải lên.', 400);
    res.status(201).json({ data: { image: publicFilePath(req.file.filename) } });
  } catch (err) { next(err); }
});

// Manager: GET /packages
router.get('/packages', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const pkgs = getDb()
      .prepare(`SELECT id, name, name_en, description, description_en, price, image, duration_minutes, features, features_en, display_order, is_active, created_at
                FROM service_packages
                ORDER BY display_order ASC, id ASC`)
      .all() as Array<{ id: number; name: string; name_en: string | null; description: string | null; description_en: string | null; price: number; image: string | null; duration_minutes: number; features: string; features_en: string | null; display_order: number; is_active: number; created_at: string }>;
    res.json({ data: pkgs });
  } catch (err) { next(err); }
});

// Manager: GET /settlements
router.get('/settlements', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const data = listSettlements({ limit: 50, page: 1 });
    res.json({ data: data.data, total: data.total });
  } catch (err) { next(err); }
});

// Manager: GET /reviews
router.get('/reviews', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    // List all reviews with technician/customer info
    const rows = getDb()
      .prepare(`SELECT r.*, o.code AS order_code, p.name AS package_name,
                       c.name AS customer_name, t.name AS technician_name
                FROM reviews r
                JOIN orders o ON o.id = r.order_id
                JOIN service_packages p ON p.id = o.package_id
                LEFT JOIN users c ON c.id = r.customer_id
                LEFT JOIN users t ON t.id = r.technician_id
                ORDER BY r.created_at DESC
                LIMIT 200`)
      .all() as Array<{ id: number; order_id: number; rating: number; content: string; created_at: string; order_code: string; package_name: string; customer_name: string; technician_name: string | null }>;
    res.json({ data: rows });
  } catch (err) { next(err); }
});

// Manager: GET /settings
router.get('/settings', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const user = getAuthUser(req);
    const settings = { ...getSystemSettings() };
    if (user?.role !== 'ADMIN') {
      // Phân quyền bảo mật: Ẩn secret key hạ tầng đối với Manager
      settings.turnstileSecret = settings.turnstileSecret ? '••••••••' : '';
      if (settings.telegramBotToken) {
        settings.telegramBotToken = `${settings.telegramBotToken.slice(0, 9)}••••••••`;
      }
    }
    res.json({ data: settings });
  } catch (err) { next(err); }
});

// Manager: PUT /settings
router.put('/settings', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const user = getAuthUser(req);
    const body = req.body || {};

    const keyMap: Record<string, string> = {
      latePenaltyMinutes: 'late_penalty_minutes',
      late_penalty_minutes: 'late_penalty_minutes',
      latePenaltyPercent: 'late_penalty_percent',
      late_penalty_percent: 'late_penalty_percent',
      freeServiceAfterMinutes: 'free_service_after_minutes',
      free_service_after_minutes: 'free_service_after_minutes',
      workingStart: 'working_start',
      working_start: 'working_start',
      workingEnd: 'working_end',
      working_end: 'working_end',
      slotDurationMinutes: 'slot_duration_minutes',
      slot_duration_minutes: 'slot_duration_minutes',
      timezone: 'timezone',
      technicianSharePercent: 'technician_share_percent',
      technician_share_percent: 'technician_share_percent',
      teamSharePercent: 'team_share_percent',
      team_share_percent: 'team_share_percent',
      teamName: 'team_name',
      team_name: 'team_name',
      university: 'university',
      workshopAddress: 'workshop_address',
      workshop_address: 'workshop_address',
      contactPhone: 'contact_phone',
      contact_phone: 'contact_phone',
      contactEmail: 'contact_email',
      contact_email: 'contact_email',
      facebookPage: 'facebook_page',
      facebook_page: 'facebook_page',
      distributorName: 'distributor_name',
      distributor_name: 'distributor_name',
      distributorUrl: 'distributor_url',
      distributor_url: 'distributor_url',
      googleMapEmbedUrl: 'google_map_embed_url',
      google_map_embed_url: 'google_map_embed_url',
      googleMapDirectUrl: 'google_map_direct_url',
      google_map_direct_url: 'google_map_direct_url',
      workingHoursDisplay: 'working_hours_display',
      working_hours_display: 'working_hours_display',
      bookingNotice: 'booking_notice',
      booking_notice: 'booking_notice',
      warrantyPolicyEnabled: 'warranty_policy_enabled',
      warranty_policy_enabled: 'warranty_policy_enabled',
      warrantyPolicyDays: 'warranty_policy_days',
      warranty_policy_days: 'warranty_policy_days',
      warrantyPolicyTitle: 'warranty_policy_title',
      warranty_policy_title: 'warranty_policy_title',
      warrantyPolicyContent: 'warranty_policy_content',
      warranty_policy_content: 'warranty_policy_content',
      telegramEnabled: 'telegram_enabled',
      telegram_enabled: 'telegram_enabled',
      telegramChatId: 'telegram_chat_id',
      telegram_chat_id: 'telegram_chat_id',
    };

    // Chỉ ADMIN mới có quyền sửa đổi Turnstile Keys, Bot Token & Telegram API URL
    if (user?.role === 'ADMIN') {
      keyMap.turnstileEnabled = 'turnstile_enabled';
      keyMap.turnstile_enabled = 'turnstile_enabled';
      keyMap.turnstileSiteKey = 'turnstile_site_key';
      keyMap.turnstile_site_key = 'turnstile_site_key';
      keyMap.turnstileSecret = 'turnstile_secret';
      keyMap.turnstile_secret = 'turnstile_secret';
      keyMap.telegramBotToken = 'telegram_bot_token';
      keyMap.telegram_bot_token = 'telegram_bot_token';
      keyMap.telegramApiUrl = 'telegram_api_url';
      keyMap.telegram_api_url = 'telegram_api_url';
    }

    for (const [prop, dbKey] of Object.entries(keyMap)) {
      if (body[prop] !== undefined) {
        setSetting(dbKey, String(body[prop]), user?.id);
      }
    }

    const updated = { ...getSystemSettings() };
    if (user?.role !== 'ADMIN') {
      updated.turnstileSecret = updated.turnstileSecret ? '••••••••' : '';
      if (updated.telegramBotToken) {
        updated.telegramBotToken = `${updated.telegramBotToken.slice(0, 9)}••••••••`;
      }
    }
    res.json({ data: updated, message: 'Cập nhật cài đặt thành công.' });
  } catch (err) { next(err); }
});

// Manager: POST /telegram/test
router.post('/telegram/test', authenticate, requireRole('MANAGER', 'ADMIN'), telegramRateLimiter, async (req, res, next) => {
  try {
    const { chatId } = req.body;
    const result = await testTelegramConnection(chatId);
    if (!result.success) {
      throw new AppError('VALIDATION_ERROR', result.message, 400);
    }
    res.json({ success: true, message: result.message });
  } catch (err) { next(err); }
});

// Manager: POST /telegram/detect-chat-id
router.post('/telegram/detect-chat-id', authenticate, requireRole('MANAGER', 'ADMIN'), telegramRateLimiter, async (_req, res, next) => {
  try {
    const result = await detectTelegramChatId();
    if (!result.success) {
      throw new AppError('VALIDATION_ERROR', result.message, 400);
    }
    res.json(result);
  } catch (err) { next(err); }
});


// Manager: GET /orders/:id/available-technicians
router.get('/orders/:id/available-technicians', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const db = getDb();
    const order = db.prepare('SELECT id, code, scheduled_date, scheduled_start, technician_id FROM orders WHERE id = ?').get(orderId) as OrderRow | undefined;
    if (!order) throw new AppError('NOT_FOUND', 'Không tìm thấy đơn hàng.', 404);

    const availableTechs = getAvailableTechnicians(order.scheduled_date, order.scheduled_start);

    const allTechs = db.prepare(`
      SELECT u.id, u.name, u.email, u.phone, u.avatar_url, tp.bio
      FROM users u
      LEFT JOIN technician_profiles tp ON tp.user_id = u.id
      WHERE u.role = 'TECHNICIAN' AND u.status = 'ACTIVE' AND u.is_deleted = 0
      ORDER BY u.name ASC
    `).all() as any[];

    const candidateIds = availableTechs.map((t) => t.id);
    const autoRecommendedId = candidateIds.length > 0
      ? candidateIds[Math.floor(Math.random() * candidateIds.length)]
      : (allTechs.length > 0 ? allTechs[0].id : null);

    res.json({
      data: {
        order: {
          id: order.id,
          code: order.code,
          scheduled_date: order.scheduled_date,
          scheduled_start: order.scheduled_start,
          current_technician_id: order.technician_id,
        },
        available_technicians: availableTechs,
        all_technicians: allTechs,
        auto_recommended_id: autoRecommendedId,
      },
    });
  } catch (err) { next(err); }
});

// Manager: POST /orders/:id/assign
router.post('/orders/:id/assign', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const technicianId = Number(req.body.technician_id || req.body.technicianId);
    
    // Double Check: Bắt buộc nhập chuỗi "tôi xác nhận" (chuẩn hóa NFC)
    const confirmText = String(req.body.confirm_text || req.body.confirmText || '');
    const isConfirmed = confirmText
      .normalize('NFC')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase() === 'tôi xác nhận'.normalize('NFC');
    if (!isConfirmed) {
      throw new AppError('VALIDATION_ERROR', 'Vui lòng nhập đúng cụm từ "tôi xác nhận" để thực hiện điều phối kỹ thuật viên.', 400);
    }

    const db = getDb();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as OrderRow | undefined;
    if (!order) throw new AppError('NOT_FOUND', 'Không tìm thấy đơn hàng.', 404);

    const tech = db.prepare('SELECT * FROM users WHERE id = ? AND role = \'TECHNICIAN\' AND is_deleted = 0').get(technicianId) as { id: number; name: string } | undefined;
    if (!tech) throw new AppError('NOT_FOUND', 'Không tìm thấy kỹ thuật viên hợp lệ.', 404);

    const currentUser = getAuthUser(req);
    const oldTechId = order.technician_id;

    db.prepare('UPDATE orders SET technician_id = ?, status = CASE WHEN status = \'PENDING\' THEN \'CONFIRMED\' ELSE status END, updated_at = datetime(\'now\') WHERE id = ?').run(technicianId, orderId);
    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);

    // Ghi Audit Log cho thao tác điều phối/đổi KTV
    writeAuditLog({
      actorId: currentUser?.id,
      actorEmail: currentUser?.email,
      action: oldTechId ? 'ORDER_REASSIGN_TECHNICIAN' : 'ORDER_ASSIGN_TECHNICIAN',
      targetType: 'ORDER',
      targetId: orderId,
      ip: req.ip,
      metadata: {
        order_code: order.code,
        old_technician_id: oldTechId,
        new_technician_id: technicianId,
        new_technician_name: tech.name,
      },
    });

    // 1. Gửi thông báo in-app cho khách hàng
    try {
      sendOrderNotification(
        order.customer_id,
        orderId,
        'ORDER_CONFIRMED',
        'Đơn đặt lịch đã có kỹ thuật viên tiếp nhận!',
        `Quản lý đã phân công kỹ thuật viên ${tech.name} phụ trách đơn ${order.code}. Kỹ thuật viên sẽ hỗ trợ bạn đúng giờ hẹn.`
      );
    } catch (e: any) {
      logger.warn({ err: e?.message, orderId }, 'Failed to send in-app notification to customer on assign');
    }

    // 2. Gửi thông báo in-app cho kỹ thuật viên được phân công
    try {
      sendOrderNotification(
        tech.id,
        orderId,
        'ORDER_ASSIGNED',
        'Bạn có đơn hàng mới được phân công!',
        `Quản lý ${currentUser?.name || ''} đã phân công bạn phụ trách đơn #${order.code}. Vui lòng kiểm tra chi tiết và chuẩn bị làm việc.`
      );
    } catch (e: any) {
      logger.warn({ err: e?.message, orderId }, 'Failed to send in-app notification to technician on assign');
    }

    // 3. Bắn thông báo điều phối thời gian thực vào Telegram Group
    try {
      notifyOrderAssigned(orderId, tech.name, currentUser?.name).catch((err) => {
        logger.error({ err: err?.message, orderId }, 'Telegram notifyOrderAssigned error');
      });
    } catch (e: any) {
      logger.warn({ err: e?.message, orderId }, 'Failed to invoke notifyOrderAssigned');
    }

    res.json({ data: updated, message: 'Phân công kỹ thuật viên thành công.' });
  } catch (err) { next(err); }
});

// Manager: PATCH /orders/:id/status
router.patch('/orders/:id/status', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const status = String(req.body.status);
    const valid = ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
    if (!valid.includes(status)) {
      throw new AppError('VALIDATION_ERROR', 'Trạng thái đơn hàng không hợp lệ.', 400);
    }

    // Double Check: Bắt buộc nhập chuỗi "tôi xác nhận" (chuẩn hóa NFC)
    const confirmText = String(req.body.confirm_text || req.body.confirmText || '');
    const isConfirmed = confirmText
      .normalize('NFC')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase() === 'tôi xác nhận'.normalize('NFC');
    if (!isConfirmed) {
      throw new AppError('VALIDATION_ERROR', 'Vui lòng nhập đúng cụm từ "tôi xác nhận" để thay đổi trạng thái đơn hàng.', 400);
    }

    const db = getDb();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as OrderRow | undefined;
    if (!order) throw new AppError('NOT_FOUND', 'Không tìm thấy đơn hàng.', 404);
    if (order.status === 'COMPLETED_UNPAID') {
      throw new AppError('CONFLICT', 'Đơn chờ thanh toán phải được KTV phụ trách xác nhận thu tiền và hoàn tất.', 409);
    }

    const currentUser = getAuthUser(req);
    const oldStatus = order.status;

    if (status === 'CANCELLED') {
      db.transaction(() => {
        db.prepare(`
          UPDATE orders SET
            status = 'CANCELLED',
            completion_result = 'CANCELLED',
            updated_at = datetime('now')
          WHERE id = ?
        `).run(orderId);
        logStatusChange(orderId, oldStatus, 'CANCELLED', currentUser?.id ?? 0, 'Quản lý cập nhật hủy đơn');
        supersedePendingOrderChangeRequests(orderId, currentUser!.id, 'Quản lý đã hủy đơn trực tiếp.');
      })();

      // 1. Thông báo in-app cho khách hàng
      try {
        sendOrderNotification(
          order.customer_id,
          orderId,
          'ORDER_CANCELLED',
          'Đơn đặt lịch đã bị hủy',
          `Đơn đặt lịch #${order.code} đã được cập nhật trạng thái hủy bởi Quản lý.`
        );
      } catch (e: any) {
        logger.warn({ err: e?.message, orderId }, 'Failed to send in-app notification to customer on cancel');
      }

      // 2. Thông báo in-app cho KTV nếu đơn đã từng được phân công
      if (order.technician_id) {
        try {
          sendOrderNotification(
            order.technician_id,
            orderId,
            'ORDER_CANCELLED',
            'Đơn phụ trách đã bị hủy',
            `Đơn #${order.code} do bạn phụ trách đã được cập nhật trạng thái hủy bởi Quản lý.`
          );
        } catch (e: any) {
          logger.warn({ err: e?.message, orderId }, 'Failed to send in-app notification to tech on cancel');
        }
      }

      // 3. Bắn Telegram báo hủy đơn
      try {
        notifyOrderCancelled(orderId, currentUser?.name).catch((err) => {
          logger.error({ err: err?.message, orderId }, 'Telegram notifyOrderCancelled error');
        });
      } catch (e: any) {
        logger.warn({ err: e?.message, orderId }, 'Failed to invoke notifyOrderCancelled');
      }
    } else {
      db.transaction(() => {
        db.prepare('UPDATE orders SET status = ?, updated_at = datetime(\'now\') WHERE id = ?').run(status, orderId);
        logStatusChange(orderId, oldStatus, status as any, currentUser?.id ?? 0, 'Quản lý cập nhật trạng thái đơn');
        if (!['PENDING', 'CONFIRMED'].includes(status)) {
          supersedePendingOrderChangeRequests(orderId, currentUser!.id, 'Quản lý đã cập nhật trạng thái xử lý đơn. Vui lòng liên hệ trực tiếp để được hỗ trợ.');
        }
      })();
    }

    if (status === 'COMPLETED' && oldStatus !== 'COMPLETED') {
      notifyOrderCompleted(orderId).catch((err) => {
        logger.error({ err: err?.message, orderId }, 'Telegram notifyOrderCompleted error');
      });
    }

    // Ghi Audit Log cho thao tác đổi trạng thái
    writeAuditLog({
      actorId: currentUser?.id,
      actorEmail: currentUser?.email,
      action: 'ORDER_UPDATE_STATUS',
      targetType: 'ORDER',
      targetId: orderId,
      ip: req.ip,
      metadata: {
        order_code: order.code,
        old_status: oldStatus,
        new_status: status,
      },
    });

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    res.json({ data: updated, message: 'Cập nhật trạng thái đơn hàng thành công.' });
  } catch (err) { next(err); }
});

// Manager: POST /packages (create new package)
router.post('/packages', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const { name, name_en, description, description_en, price, duration_minutes, features, features_en, image, is_active } = req.body;
    if (!name || price == null) {
      throw new AppError('VALIDATION_ERROR', 'Vui lòng điền đầy đủ tên gói và giá.', 400);
    }
    const db = getDb();
    const result = db.prepare(`
      INSERT INTO service_packages (name, name_en, description, description_en, price, image, duration_minutes, features, features_en, is_active, display_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 99)
    `).run(
      String(name).trim(),
      name_en ? String(name_en).trim() : String(name).trim(),
      description ? String(description).trim() : '',
      description_en ? String(description_en).trim() : (description ? String(description).trim() : ''),
      Number(price),
      image ? String(image).trim() : null,
      Number(duration_minutes) || 60,
      features ? String(features).trim() : '',
      features_en ? String(features_en).trim() : (features ? String(features).trim() : ''),
      is_active !== undefined ? (is_active ? 1 : 0) : 1
    );
    const newPkg = db.prepare('SELECT * FROM service_packages WHERE id = ?').get(Number(result.lastInsertRowid));
    res.json({ data: newPkg, message: 'Tạo gói dịch vụ thành công.' });
  } catch (err) { next(err); }
});

// Manager: PATCH /packages/:id (update package)
router.patch('/packages/:id', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const db = getDb();
    const current = db.prepare('SELECT * FROM service_packages WHERE id = ?').get(id) as any;
    if (!current) throw new AppError('NOT_FOUND', 'Không tìm thấy gói dịch vụ.', 404);

    const name = req.body.name !== undefined ? String(req.body.name).trim() : current.name;
    const name_en = req.body.name_en !== undefined ? String(req.body.name_en).trim() : (current.name_en || current.name);
    const description = req.body.description !== undefined ? String(req.body.description).trim() : current.description;
    const description_en = req.body.description_en !== undefined ? String(req.body.description_en).trim() : (current.description_en || current.description);
    const price = req.body.price !== undefined ? Number(req.body.price) : current.price;
    const duration_minutes = req.body.duration_minutes !== undefined ? Number(req.body.duration_minutes) : current.duration_minutes;
    const features = req.body.features !== undefined ? String(req.body.features).trim() : current.features;
    const features_en = req.body.features_en !== undefined ? String(req.body.features_en).trim() : (current.features_en || current.features);
    const image = req.body.image !== undefined
      ? (req.body.image ? String(req.body.image).trim() : null)
      : current.image;
    const is_active = req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : current.is_active;

    db.prepare(`
      UPDATE service_packages 
      SET name = ?, name_en = ?, description = ?, description_en = ?, price = ?, image = ?, duration_minutes = ?, features = ?, features_en = ?, is_active = ?
      WHERE id = ?
    `).run(name, name_en, description, description_en, price, image, duration_minutes, features, features_en, is_active, id);

    const updated = db.prepare('SELECT * FROM service_packages WHERE id = ?').get(id);
    res.json({ data: updated, message: 'Cập nhật gói dịch vụ thành công.' });
  } catch (err) { next(err); }
});

// Manager: DELETE /packages/:id (toggle active/inactive)
router.delete('/packages/:id', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const db = getDb();
    const current = db.prepare('SELECT * FROM service_packages WHERE id = ?').get(id) as any;
    if (!current) throw new AppError('NOT_FOUND', 'Không tìm thấy gói dịch vụ.', 404);

    const newStatus = current.is_active ? 0 : 1;
    db.prepare('UPDATE service_packages SET is_active = ? WHERE id = ?').run(newStatus, id);
    res.json({ message: newStatus ? 'Đã kích hoạt gói dịch vụ.' : 'Đã tắt gói dịch vụ.' });
  } catch (err) { next(err); }
});

// Manager: POST /settlements (execute settlement)
router.post('/settlements', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const technicianId = Number(req.body.technician_id || req.body.technicianId);
    const notes = req.body.notes ? String(req.body.notes) : undefined;
    const authUser = getAuthUser(req);
    const managerId = authUser ? authUser.id : 1;
    const result = createSettlement(technicianId, managerId, notes);

    writeAuditLog({
      actorId: authUser?.id,
      actorEmail: authUser?.email,
      action: 'SETTLEMENT_CREATE',
      targetType: 'SETTLEMENT',
      targetId: result.id,
      ip: req.ip,
      metadata: {
        settlement_code: result.settlement_code,
        technician_id: technicianId,
        amount: result.amount,
        notes: notes ?? null,
      },
    });

    res.json({ data: result, message: 'Tạo phiếu quyết toán thành công.' });
  } catch (err) { next(err); }
});

// Manager: PATCH /settlements/:id/payout-status (update payout status: PENDING / TRANSFERRED)
router.patch('/settlements/:id/payout-status', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const payoutStatus = String(req.body.payout_status || req.body.payoutStatus || '').toUpperCase();
    if (!['PENDING', 'TRANSFERRED'].includes(payoutStatus)) {
      throw new AppError('VALIDATION_ERROR', 'Trạng thái chuyển khoản phải là PENDING hoặc TRANSFERRED.', 400);
    }
    const currentUser = getAuthUser(req)!;
    const updated = updateSettlementPayoutStatus(id, payoutStatus as 'PENDING' | 'TRANSFERRED', currentUser.id);

    writeAuditLog({
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: 'SETTLEMENT_PAYOUT_STATUS_CHANGE',
      targetType: 'SETTLEMENT',
      targetId: id,
      ip: req.ip,
      metadata: {
        settlement_code: updated.settlement_code,
        technician_id: updated.technician_id,
        amount: updated.amount,
        payout_status: payoutStatus,
      },
    });

    res.json({
      data: updated,
      message: payoutStatus === 'TRANSFERRED' ? 'Đã đánh dấu đã chuyển khoản hoa hồng thành công.' : 'Đã chuyển trạng thái về chưa chuyển.',
    });
  } catch (err) { next(err); }
});

// Manager: GET /audit-logs (activity log history)
router.get('/audit-logs', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const offset = (page - 1) * limit;
    const action = req.query.action ? String(req.query.action) : undefined;
    const targetType = req.query.target_type || req.query.targetType ? String(req.query.target_type || req.query.targetType) : undefined;
    const search = req.query.search || req.query.q ? String(req.query.search || req.query.q) : undefined;

    const result = queryAuditLogs({ limit, offset, action, targetType, search });
    res.json({
      data: result.data,
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    });
  } catch (err) { next(err); }
});

// Manager: DELETE /reviews/:id (delete review)
router.delete('/reviews/:id', authenticate, requireRole('MANAGER', 'ADMIN'), (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const db = getDb();
    db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
    res.json({ message: 'Đã xóa đánh giá thành công.' });
  } catch (err) { next(err); }
});

// Manager: GET /export?type=orders|settlements|financial&format=xlsx|csv
router.get('/export', authenticate, requireRole('MANAGER', 'ADMIN'), async (req, res, next) => {
  try {
    const type = (req.query.type as 'orders' | 'settlements' | 'financial') || 'orders';
    const format = (req.query.format as 'xlsx' | 'csv') || 'xlsx';
    const from = req.query.from ? String(req.query.from) : undefined;
    const to = req.query.to ? String(req.query.to) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;
    const technicianId = req.query.technician_id ? Number(req.query.technician_id) : undefined;

    const { generateExportData } = await import('../services/exportService.js');
    const { buffer, mimeType, filename } = generateExportData({
      type,
      format,
      from,
      to,
      status,
      technicianId,
    });

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
