import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { authenticate, getAuthUser, requireRole } from '../middleware/auth.js';
import { getDb } from '../config/database.js';
import config from '../config/index.js';
import { AppError } from '../utils/AppError.js';
import { imageArrayUpload } from '../utils/upload.js';

const router = Router();
const NAME_STYLES = new Set(['classic', 'sunset', 'ocean', 'neon', 'royal']);
const POST_EFFECTS = new Set(['plain', 'polaroid', 'glow', 'film']);

interface TechnicianCommunitySettings {
  extra_enabled: number;
  posts_enabled: number;
  post_effects_enabled: number;
  post_max_images: number;
  post_cooldown_minutes: number;
  display_name_style: string;
  generation_tag_name: string | null;
  last_post_at: string | null;
}

function getSettings(technicianId: number): TechnicianCommunitySettings {
  const settings = getDb().prepare(`
    SELECT tp.extra_enabled, tp.posts_enabled, tp.post_effects_enabled,
           tp.post_max_images, tp.post_cooldown_minutes, tp.display_name_style,
           tp.last_post_at,
           gt.name AS generation_tag_name
    FROM technician_profiles tp
    LEFT JOIN technician_generation_tags gt ON gt.id = tp.generation_tag_id
    WHERE tp.user_id = ?
  `).get(technicianId) as TechnicianCommunitySettings | undefined;

  if (!settings) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy hồ sơ kỹ thuật viên.', 404);
  }
  return settings;
}

function removeUploadedFiles(files: Express.Multer.File[]): void {
  for (const file of files) {
    const filePath = path.join(config.uploadDir, path.basename(file.filename));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
}

function getUploadedFiles(req: Request): Express.Multer.File[] {
  return Array.isArray(req.files) ? req.files : [];
}

function uploadPostImages(req: Request, res: Response, next: NextFunction): void {
  imageArrayUpload(req, res, (error) => {
    if (!error) {
      next();
      return;
    }
    try {
      removeUploadedFiles(getUploadedFiles(req));
    } catch (cleanupError) {
      console.error('Failed to clean up partially uploaded technician post images:', cleanupError);
    }
    next(error);
  });
}

function requirePostingAccess(req: Request, _res: Response, next: NextFunction): void {
  try {
    const user = getAuthUser(req)!;
    const settings = getSettings(user.id);
    if (!settings.posts_enabled) {
      throw new AppError('FORBIDDEN', 'Quyền đăng bài chưa được quản lý bật.', 403);
    }

    const elapsedRow = settings.last_post_at
      ? getDb().prepare(`SELECT CAST(strftime('%s', 'now') AS INTEGER) - CAST(strftime('%s', ?) AS INTEGER) AS elapsed_seconds`)
        .get(settings.last_post_at) as { elapsed_seconds: number } | undefined
      : undefined;
    const secondsRemaining = settings.last_post_at
      ? Math.max(0, settings.post_cooldown_minutes * 60 - Number(elapsedRow?.elapsed_seconds || 0))
      : 0;
    if (secondsRemaining > 0) {
      throw new AppError('RATE_LIMITED', `Bạn có thể đăng bài mới sau ${Math.ceil(secondsRemaining / 60)} phút nữa.`, 429, { seconds_remaining: secondsRemaining });
    }

    next();
  } catch (error) {
    next(error);
  }
}

router.get('/community', authenticate, requireRole('TECHNICIAN'), (req, res, next) => {
  try {
    const user = getAuthUser(req)!;
    const db = getDb();
    const settings = getSettings(user.id);
    const elapsedRow = settings.last_post_at
      ? db.prepare(`SELECT CAST(strftime('%s', 'now') AS INTEGER) - CAST(strftime('%s', ?) AS INTEGER) AS elapsed_seconds`)
        .get(settings.last_post_at) as { elapsed_seconds: number } | undefined
      : undefined;
    const secondsRemaining = settings.last_post_at
      ? Math.max(0, settings.post_cooldown_minutes * 60 - Number(elapsedRow?.elapsed_seconds || 0))
      : 0;
    const posts = db.prepare(`
      SELECT id, title, description, effect, created_at
      FROM technician_posts
      WHERE technician_id = ?
      ORDER BY created_at DESC
      LIMIT 50
    `).all(user.id) as Array<{ id: number; title: string; description: string | null; effect: string; created_at: string }>;
    const getImages = db.prepare(`
      SELECT image_path
      FROM technician_post_images
      WHERE post_id = ?
      ORDER BY display_order ASC, id ASC
    `);
    const postsWithImages = posts.map((post) => ({
      ...post,
      images: (getImages.all(post.id) as Array<{ image_path: string }>).map((image) => image.image_path),
    }));

    res.json({
      data: {
        ...settings,
        display_name_style: settings.extra_enabled ? settings.display_name_style : 'classic',
        seconds_until_next_post: secondsRemaining,
        posts: postsWithImages,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/community/name-style', authenticate, requireRole('TECHNICIAN'), (req, res, next) => {
  try {
    const user = getAuthUser(req)!;
    const style = String(req.body.style ?? '');
    if (!NAME_STYLES.has(style)) {
      throw new AppError('VALIDATION_ERROR', 'Kiểu tên hiển thị không hợp lệ.', 400);
    }
    const settings = getSettings(user.id);
    if (!settings.extra_enabled) {
      throw new AppError('FORBIDDEN', 'Gói Extra chưa được quản lý kích hoạt.', 403);
    }
    getDb().prepare('UPDATE technician_profiles SET display_name_style = ?, updated_at = datetime(\'now\') WHERE user_id = ?')
      .run(style, user.id);
    res.json({ data: { display_name_style: style } });
  } catch (error) {
    next(error);
  }
});

router.post('/community/posts', authenticate, requireRole('TECHNICIAN'), requirePostingAccess, uploadPostImages, (req, res, next) => {
  const files = getUploadedFiles(req);
  try {
    const user = getAuthUser(req)!;
    const db = getDb();
    const settings = getSettings(user.id);
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const requestedEffect = typeof req.body.effect === 'string' ? req.body.effect : 'plain';

    if (title.length < 1 || title.length > 80) {
      throw new AppError('VALIDATION_ERROR', 'Tiêu đề phải có từ 1 đến 80 ký tự.', 400);
    }
    if (description.length > 240) {
      throw new AppError('VALIDATION_ERROR', 'Mô tả không được vượt quá 240 ký tự.', 400);
    }
    if (files.length < 1 || files.length > settings.post_max_images) {
      throw new AppError('VALIDATION_ERROR', `Bài đăng cần từ 1 đến ${settings.post_max_images} ảnh.`, 400);
    }
    if (!POST_EFFECTS.has(requestedEffect)) {
      throw new AppError('VALIDATION_ERROR', 'Hiệu ứng bài đăng không hợp lệ.', 400);
    }
    if (!settings.post_effects_enabled && requestedEffect !== 'plain') {
      throw new AppError('FORBIDDEN', 'Quyền dùng hiệu ứng bài đăng chưa được bật.', 403);
    }

    const createPost = db.transaction(() => {
      const lastPost = db.prepare('SELECT last_post_at FROM technician_profiles WHERE user_id = ?')
        .get(user.id) as { last_post_at: string | null };
      const elapsedRow = lastPost?.last_post_at
        ? db.prepare(`SELECT CAST(strftime('%s', 'now') AS INTEGER) - CAST(strftime('%s', ?) AS INTEGER) AS elapsed_seconds`)
          .get(lastPost.last_post_at) as { elapsed_seconds: number } | undefined
        : undefined;
      const secondsRemaining = lastPost?.last_post_at
        ? Math.max(0, settings.post_cooldown_minutes * 60 - Number(elapsedRow?.elapsed_seconds || 0))
        : 0;
      if (secondsRemaining > 0) {
        throw new AppError('RATE_LIMITED', `Bạn có thể đăng bài mới sau ${Math.ceil(secondsRemaining / 60)} phút nữa.`, 429, { seconds_remaining: secondsRemaining });
      }

      const result = db.prepare(`
        INSERT INTO technician_posts (technician_id, title, description, effect)
        VALUES (?, ?, ?, ?)
      `).run(user.id, title, description || null, requestedEffect);
      const insertImage = db.prepare(`
        INSERT INTO technician_post_images (post_id, image_path, display_order)
        VALUES (?, ?, ?)
      `);
      files.forEach((file, index) => {
        insertImage.run(Number(result.lastInsertRowid), `/uploads/${path.basename(file.filename)}`, index);
      });
      db.prepare('UPDATE technician_profiles SET last_post_at = datetime(\'now\') WHERE user_id = ?').run(user.id);
      return Number(result.lastInsertRowid);
    });
    const postId = createPost();
    res.status(201).json({ data: { id: postId }, message: 'Đã đăng bài thành công.' });
  } catch (error) {
    try {
      removeUploadedFiles(files);
    } catch (cleanupError) {
      console.error('Failed to clean up rejected technician post uploads:', cleanupError);
    }
    next(error);
  }
});

router.delete('/community/posts/:postId', authenticate, requireRole('TECHNICIAN'), (req, res, next) => {
  try {
    const user = getAuthUser(req)!;
    const postId = Number(req.params.postId);
    const db = getDb();
    const post = db.prepare('SELECT id FROM technician_posts WHERE id = ? AND technician_id = ?')
      .get(postId, user.id) as { id: number } | undefined;
    if (!post) throw new AppError('NOT_FOUND', 'Không tìm thấy bài đăng.', 404);

    const images = db.prepare('SELECT image_path FROM technician_post_images WHERE post_id = ?')
      .all(postId) as Array<{ image_path: string }>;
    db.prepare('DELETE FROM technician_posts WHERE id = ? AND technician_id = ?').run(postId, user.id);
    for (const image of images) {
      const filePath = path.join(config.uploadDir, path.basename(image.image_path));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    res.json({ message: 'Đã xóa bài đăng.' });
  } catch (error) {
    next(error);
  }
});

export default router;
