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
const TEXT_ANIMATIONS = new Set(['none', 'pulse', 'glow']);
const TEXT_FONT_FAMILIES = new Set(['default', 'sans', 'serif', 'mono']);
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

interface TextStyleValues {
  color: string | null;
  animation: string;
  fontFamily: string;
  outlineColor: string;
  outlineWidth: number;
  brightness: number;
  softShadow: number;
  typing: number;
  glowBlur: number;
}

interface TextStyleFields {
  color: string;
  animation: string;
  fontFamily: string;
  outlineColor: string;
  outlineWidth: string;
  brightness: string;
  softShadow: string;
  typing: string;
  glowBlur: string;
}

const NAME_STYLE_FIELDS: TextStyleFields = {
  color: 'color',
  animation: 'animation',
  fontFamily: 'font_family',
  outlineColor: 'outline_color',
  outlineWidth: 'outline_width',
  brightness: 'brightness',
  softShadow: 'soft_shadow',
  typing: 'typing',
  glowBlur: 'glow_blur',
};

const POST_STYLE_FIELDS: TextStyleFields = {
  color: 'title_color',
  animation: 'title_animation',
  fontFamily: 'title_font_family',
  outlineColor: 'title_outline_color',
  outlineWidth: 'title_outline_width',
  brightness: 'title_brightness',
  softShadow: 'title_soft_shadow',
  typing: 'title_typing',
  glowBlur: 'title_glow_blur',
};

const DEFAULT_TEXT_STYLE: TextStyleValues = {
  color: null,
  animation: 'none',
  fontFamily: 'default',
  outlineColor: '#ffffff',
  outlineWidth: 0,
  brightness: 100,
  softShadow: 0,
  typing: 0,
  glowBlur: 12,
};

function parseBinarySetting(raw: unknown, fallback: number, message: string): number {
  if (raw === undefined) return fallback;
  if (raw === true || raw === 1 || raw === '1' || raw === 'true') return 1;
  if (raw === false || raw === 0 || raw === '0' || raw === 'false') return 0;
  throw new AppError('VALIDATION_ERROR', message, 400);
}

function parseTextStyle(
  body: Record<string, unknown>,
  fields: TextStyleFields,
  fallback: TextStyleValues,
): TextStyleValues {
  const rawColor = body[fields.color];
  if (rawColor !== undefined && rawColor !== null && typeof rawColor !== 'string') {
    throw new AppError('VALIDATION_ERROR', 'Màu chữ không hợp lệ.', 400);
  }
  const color = rawColor === undefined
    ? fallback.color
    : (typeof rawColor === 'string' && rawColor.trim() ? rawColor.trim() : null);
  if (color !== null && !HEX_COLOR_PATTERN.test(color)) {
    throw new AppError('VALIDATION_ERROR', 'Màu chữ không hợp lệ.', 400);
  }

  const rawAnimation = body[fields.animation];
  if (rawAnimation !== undefined && typeof rawAnimation !== 'string') {
    throw new AppError('VALIDATION_ERROR', 'Hiệu ứng chữ không hợp lệ.', 400);
  }
  const animation = rawAnimation === undefined ? fallback.animation : rawAnimation;
  if (!TEXT_ANIMATIONS.has(animation)) {
    throw new AppError('VALIDATION_ERROR', 'Hiệu ứng chữ không hợp lệ.', 400);
  }

  const rawFontFamily = body[fields.fontFamily];
  if (rawFontFamily !== undefined && typeof rawFontFamily !== 'string') {
    throw new AppError('VALIDATION_ERROR', 'Kiểu chữ không hợp lệ.', 400);
  }
  const fontFamily = rawFontFamily === undefined ? fallback.fontFamily : rawFontFamily;
  if (!TEXT_FONT_FAMILIES.has(fontFamily)) {
    throw new AppError('VALIDATION_ERROR', 'Kiểu chữ không hợp lệ.', 400);
  }

  const rawOutlineColor = body[fields.outlineColor];
  if (rawOutlineColor !== undefined && typeof rawOutlineColor !== 'string') {
    throw new AppError('VALIDATION_ERROR', 'Màu viền không hợp lệ.', 400);
  }
  const outlineColor = rawOutlineColor === undefined ? fallback.outlineColor : rawOutlineColor.trim();
  if (!HEX_COLOR_PATTERN.test(outlineColor)) {
    throw new AppError('VALIDATION_ERROR', 'Màu viền không hợp lệ.', 400);
  }

  const readNumber = (field: string, previous: number): number => {
    const raw = body[field];
    if (raw === undefined) return previous;
    if (typeof raw !== 'number' && typeof raw !== 'string') {
      throw new AppError('VALIDATION_ERROR', 'Giá trị kiểu chữ không hợp lệ.', 400);
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new AppError('VALIDATION_ERROR', 'Giá trị kiểu chữ không hợp lệ.', 400);
    }
    return value;
  };
  const outlineWidth = readNumber(fields.outlineWidth, fallback.outlineWidth);
  if (outlineWidth < 0 || outlineWidth > 2 || !Number.isInteger(outlineWidth * 2)) {
    throw new AppError('VALIDATION_ERROR', 'Độ dày viền phải từ 0 đến 2 px, theo bước 0,5 px.', 400);
  }
  const brightness = readNumber(fields.brightness, fallback.brightness);
  if (!Number.isInteger(brightness) || brightness < 50 || brightness > 150) {
    throw new AppError('VALIDATION_ERROR', 'Độ sáng phải từ 50% đến 150%.', 400);
  }
  const glowBlur = readNumber(fields.glowBlur, fallback.glowBlur);
  if (!Number.isInteger(glowBlur) || glowBlur < 0 || glowBlur > 32) {
    throw new AppError('VALIDATION_ERROR', 'Độ nhòe ánh sáng phải từ 0 đến 32 px.', 400);
  }

  const softShadow = parseBinarySetting(
    body[fields.softShadow],
    fallback.softShadow,
    'Thiết lập bóng chữ không hợp lệ.',
  );
  const typing = parseBinarySetting(
    body[fields.typing],
    fallback.typing,
    'Thiết lập gõ chữ không hợp lệ.',
  );
  if (typing && animation !== 'none') {
    throw new AppError('VALIDATION_ERROR', 'Chỉ chọn một hiệu ứng chuyển động chữ tại một thời điểm.', 400);
  }

  return { color, animation, fontFamily, outlineColor, outlineWidth, brightness, softShadow, typing, glowBlur };
}

function hasTextStyleFields(body: Record<string, unknown>, fields: TextStyleFields): boolean {
  return Object.values(fields).some((field) => body[field] !== undefined);
}

interface TechnicianCommunitySettings {
  extra_enabled: number;
  posts_enabled: number;
  post_effects_enabled: number;
  post_max_images: number;
  post_cooldown_minutes: number;
  display_name_style: string;
  display_name_color: string | null;
  display_name_animation: string;
  display_name_font_family: string;
  display_name_outline_color: string;
  display_name_outline_width: number;
  display_name_brightness: number;
  display_name_soft_shadow: number;
  display_name_typing: number;
  display_name_glow_blur: number;
  generation_tag_name: string | null;
  last_post_at: string | null;
}

function getSettings(technicianId: number): TechnicianCommunitySettings {
  const settings = getDb().prepare(`
    SELECT tp.extra_enabled, tp.posts_enabled, tp.post_effects_enabled,
           tp.post_max_images, tp.post_cooldown_minutes, tp.display_name_style,
           tp.display_name_color, tp.display_name_animation, tp.display_name_font_family,
           tp.display_name_outline_color, tp.display_name_outline_width, tp.display_name_brightness,
           tp.display_name_soft_shadow, tp.display_name_typing, tp.display_name_glow_blur,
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

function requirePostEditingAccess(req: Request, _res: Response, next: NextFunction): void {
  try {
    const user = getAuthUser(req)!;
    const postId = Number(req.params.postId);
    if (!Number.isSafeInteger(postId) || postId < 1) {
      throw new AppError('VALIDATION_ERROR', 'Mã bài đăng không hợp lệ.', 400);
    }
    const post = getDb().prepare('SELECT id FROM technician_posts WHERE id = ? AND technician_id = ?')
      .get(postId, user.id) as { id: number } | undefined;
    if (!post) throw new AppError('NOT_FOUND', 'Không tìm thấy bài đăng.', 404);
    if (!getSettings(user.id).posts_enabled) {
      throw new AppError('FORBIDDEN', 'Quyền đăng bài đang tắt; không thể chỉnh sửa bài đăng.', 403);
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
      SELECT id, title, description, effect, title_color, title_animation,
             title_font_family, title_outline_color, title_outline_width,
             title_brightness, title_soft_shadow, title_typing, title_glow_blur, created_at
      FROM technician_posts
      WHERE technician_id = ?
      ORDER BY created_at DESC
      LIMIT 50
    `).all(user.id) as Array<{
      id: number; title: string; description: string | null; effect: string;
      title_color: string | null; title_animation: string; title_font_family: string;
      title_outline_color: string; title_outline_width: number; title_brightness: number;
      title_soft_shadow: number; title_typing: number; title_glow_blur: number; created_at: string;
    }>;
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
        display_name_color: settings.extra_enabled ? settings.display_name_color : null,
        display_name_animation: settings.extra_enabled ? settings.display_name_animation : 'none',
        display_name_font_family: settings.extra_enabled ? settings.display_name_font_family : 'default',
        display_name_outline_color: settings.extra_enabled ? settings.display_name_outline_color : '#ffffff',
        display_name_outline_width: settings.extra_enabled ? settings.display_name_outline_width : 0,
        display_name_brightness: settings.extra_enabled ? settings.display_name_brightness : 100,
        display_name_soft_shadow: settings.extra_enabled ? settings.display_name_soft_shadow : 0,
        display_name_typing: settings.extra_enabled ? settings.display_name_typing : 0,
        display_name_glow_blur: settings.extra_enabled ? settings.display_name_glow_blur : 12,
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
    const textStyle = parseTextStyle(req.body, NAME_STYLE_FIELDS, {
      color: settings.display_name_color,
      animation: settings.display_name_animation,
      fontFamily: settings.display_name_font_family,
      outlineColor: settings.display_name_outline_color,
      outlineWidth: settings.display_name_outline_width,
      brightness: settings.display_name_brightness,
      softShadow: settings.display_name_soft_shadow,
      typing: settings.display_name_typing,
      glowBlur: settings.display_name_glow_blur,
    });
    getDb().prepare(`
      UPDATE technician_profiles
      SET display_name_style = ?, display_name_color = ?, display_name_animation = ?,
          display_name_font_family = ?, display_name_outline_color = ?, display_name_outline_width = ?,
          display_name_brightness = ?, display_name_soft_shadow = ?, display_name_typing = ?,
          display_name_glow_blur = ?,
          updated_at = datetime('now')
      WHERE user_id = ?
    `).run(
      style,
      textStyle.color,
      textStyle.animation,
      textStyle.fontFamily,
      textStyle.outlineColor,
      textStyle.outlineWidth,
      textStyle.brightness,
      textStyle.softShadow,
      textStyle.typing,
      textStyle.glowBlur,
      user.id,
    );
    res.json({
      data: {
        display_name_style: style,
        display_name_color: textStyle.color,
        display_name_animation: textStyle.animation,
        display_name_font_family: textStyle.fontFamily,
        display_name_outline_color: textStyle.outlineColor,
        display_name_outline_width: textStyle.outlineWidth,
        display_name_brightness: textStyle.brightness,
        display_name_soft_shadow: textStyle.softShadow,
        display_name_typing: textStyle.typing,
        display_name_glow_blur: textStyle.glowBlur,
      },
    });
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
    if (req.body.effect !== undefined && typeof req.body.effect !== 'string') {
      throw new AppError('VALIDATION_ERROR', 'Hiệu ứng bài đăng không hợp lệ.', 400);
    }
    const requestedEffect = typeof req.body.effect === 'string' ? req.body.effect : 'plain';
    const titleStyle = parseTextStyle(req.body, POST_STYLE_FIELDS, DEFAULT_TEXT_STYLE);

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
    if (!settings.post_effects_enabled && (
      requestedEffect !== 'plain'
      || titleStyle.color !== null
      || titleStyle.animation !== 'none'
      || titleStyle.fontFamily !== 'default'
      || titleStyle.outlineColor !== '#ffffff'
      || titleStyle.outlineWidth !== 0
      || titleStyle.brightness !== 100
      || titleStyle.softShadow !== 0
      || titleStyle.typing !== 0
      || titleStyle.glowBlur !== 12
    )) {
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
        INSERT INTO technician_posts (
          technician_id, title, description, effect, title_color, title_animation,
          title_font_family, title_outline_color, title_outline_width, title_brightness, title_soft_shadow,
          title_typing, title_glow_blur
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        user.id,
        title,
        description || null,
        requestedEffect,
        titleStyle.color,
        titleStyle.animation,
        titleStyle.fontFamily,
        titleStyle.outlineColor,
        titleStyle.outlineWidth,
        titleStyle.brightness,
        titleStyle.softShadow,
        titleStyle.typing,
        titleStyle.glowBlur,
      );
      const insertImage = db.prepare(`
        INSERT INTO technician_post_images (post_id, image_path, display_order)
        VALUES (?, ?, ?)
      `);
      files.forEach((file, index) => {
        insertImage.run(Number(result.lastInsertRowid), `/uploads/${path.basename(file.filename)}`, index);
      });
      db.prepare('UPDATE technician_profiles SET last_post_at = datetime(\'now\'), updated_at = datetime(\'now\') WHERE user_id = ?').run(user.id);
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

router.patch(
  '/community/posts/:postId',
  authenticate,
  requireRole('TECHNICIAN'),
  requirePostEditingAccess,
  uploadPostImages,
  (req, res, next) => {
  const files = getUploadedFiles(req);
  try {
    const user = getAuthUser(req)!;
    const postId = Number(req.params.postId);
    if (!Number.isSafeInteger(postId) || postId < 1) {
      throw new AppError('VALIDATION_ERROR', 'Mã bài đăng không hợp lệ.', 400);
    }

    const db = getDb();
    const existing = db.prepare(`
      SELECT id, title, description, effect, title_color, title_animation,
             title_font_family, title_outline_color, title_outline_width,
             title_brightness, title_soft_shadow, title_typing, title_glow_blur
      FROM technician_posts
      WHERE id = ? AND technician_id = ?
    `).get(postId, user.id) as {
      id: number;
      title: string;
      description: string | null;
      effect: string;
      title_color: string | null;
      title_animation: string;
      title_font_family: string;
      title_outline_color: string;
      title_outline_width: number;
      title_brightness: number;
      title_soft_shadow: number;
      title_typing: number;
      title_glow_blur: number;
    } | undefined;
    if (!existing) throw new AppError('NOT_FOUND', 'Không tìm thấy bài đăng.', 404);

    const settings = getSettings(user.id);
    if (!settings.posts_enabled) {
      throw new AppError('FORBIDDEN', 'Quyền đăng bài đang tắt; không thể chỉnh sửa bài đăng.', 403);
    }
    const title = req.body.title === undefined
      ? existing.title
      : (typeof req.body.title === 'string' ? req.body.title.trim() : '');
    const description = req.body.description === undefined
      ? existing.description
      : (req.body.description === null
        ? null
        : (typeof req.body.description === 'string' ? req.body.description.trim() || null : undefined));
    if (title.length < 1 || title.length > 80) {
      throw new AppError('VALIDATION_ERROR', 'Tiêu đề phải có từ 1 đến 80 ký tự.', 400);
    }
    if (description === undefined) {
      throw new AppError('VALIDATION_ERROR', 'Mô tả không hợp lệ.', 400);
    }
    if (description && description.length > 240) {
      throw new AppError('VALIDATION_ERROR', 'Mô tả không được vượt quá 240 ký tự.', 400);
    }

    const effect = req.body.effect === undefined
      ? existing.effect
      : (typeof req.body.effect === 'string' ? req.body.effect : '');
    if (!POST_EFFECTS.has(effect)) {
      throw new AppError('VALIDATION_ERROR', 'Hiệu ứng bài đăng không hợp lệ.', 400);
    }
    const hasStyleChanges = hasTextStyleFields(req.body, POST_STYLE_FIELDS);
    if (!settings.post_effects_enabled && (req.body.effect !== undefined || hasStyleChanges)) {
      throw new AppError('FORBIDDEN', 'Quyền tùy chỉnh hiệu ứng bài đăng chưa được bật.', 403);
    }

    const titleStyle = parseTextStyle(req.body, POST_STYLE_FIELDS, {
      color: existing.title_color,
      animation: existing.title_animation,
      fontFamily: existing.title_font_family,
      outlineColor: existing.title_outline_color,
      outlineWidth: existing.title_outline_width,
      brightness: existing.title_brightness,
      softShadow: existing.title_soft_shadow,
      typing: existing.title_typing,
      glowBlur: existing.title_glow_blur,
    });
    if (files.length > settings.post_max_images) {
      throw new AppError('VALIDATION_ERROR', `Bài đăng được phép có tối đa ${settings.post_max_images} ảnh.`, 400);
    }

    const updated = db.transaction(() => {
      const currentImages = files.length
        ? db.prepare('SELECT image_path FROM technician_post_images WHERE post_id = ?')
          .all(postId) as Array<{ image_path: string }>
        : [];
      db.prepare(`
        UPDATE technician_posts
        SET title = ?, description = ?, effect = ?, title_color = ?, title_animation = ?,
            title_font_family = ?, title_outline_color = ?, title_outline_width = ?,
            title_brightness = ?, title_soft_shadow = ?, title_typing = ?, title_glow_blur = ?
        WHERE id = ? AND technician_id = ?
      `).run(
        title,
        description,
        effect,
        titleStyle.color,
        titleStyle.animation,
        titleStyle.fontFamily,
        titleStyle.outlineColor,
        titleStyle.outlineWidth,
        titleStyle.brightness,
        titleStyle.softShadow,
        titleStyle.typing,
        titleStyle.glowBlur,
        postId,
        user.id,
      );

      if (files.length) {
        db.prepare('DELETE FROM technician_post_images WHERE post_id = ?').run(postId);
        const insertImage = db.prepare(`
          INSERT INTO technician_post_images (post_id, image_path, display_order)
          VALUES (?, ?, ?)
        `);
        files.forEach((file, index) => {
          insertImage.run(postId, `/uploads/${path.basename(file.filename)}`, index);
        });
      }
      db.prepare('UPDATE technician_profiles SET updated_at = datetime(\'now\') WHERE user_id = ?').run(user.id);
      const updatedPost = db.prepare(`
        SELECT id, title, description, effect, title_color, title_animation,
               title_font_family, title_outline_color, title_outline_width,
               title_brightness, title_soft_shadow, title_typing, title_glow_blur, is_hidden, created_at
        FROM technician_posts
        WHERE id = ? AND technician_id = ?
      `).get(postId, user.id) as Record<string, unknown>;
      const images = db.prepare(`
        SELECT image_path
        FROM technician_post_images
        WHERE post_id = ?
        ORDER BY display_order ASC, id ASC
      `).all(postId) as Array<{ image_path: string }>;
      return {
        oldImagePaths: currentImages.map((image) => image.image_path),
        post: {
          ...updatedPost,
          images: images.map((image) => image.image_path),
        },
      };
    })();

    for (const imagePath of updated.oldImagePaths) {
      const filePath = path.join(config.uploadDir, path.basename(imagePath));
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch (cleanupError) {
        console.error('Failed to remove replaced technician post image:', cleanupError);
      }
    }

    res.json({
      data: updated.post,
      message: 'Đã cập nhật bài đăng.',
    });
  } catch (error) {
    try {
      removeUploadedFiles(files);
    } catch (cleanupError) {
      console.error('Failed to clean up rejected technician post update uploads:', cleanupError);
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
    db.transaction(() => {
      db.prepare('DELETE FROM technician_posts WHERE id = ? AND technician_id = ?').run(postId, user.id);
      db.prepare('UPDATE technician_profiles SET updated_at = datetime(\'now\') WHERE user_id = ?').run(user.id);
    })();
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
