import type { NextFunction, Request, Response } from 'express';
import { getAuthUser } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';
import { createOrderChangeRequest, getOrderChangeSlots, listOrderChangeRequests, reviewOrderChangeRequest } from '../services/orderChangeService.js';

const id = (value: string) => {
  const number = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(number)) throw new AppError('VALIDATION_ERROR', 'Mã định danh không hợp lệ.', 400);
  return number;
};
export function listOrderChangesHandler(req: Request, res: Response, next: NextFunction) {
  try { res.setHeader('Cache-Control', 'no-store, private'); res.json({ data: listOrderChangeRequests(id(req.params.id), getAuthUser(req)!) }); } catch (err) { next(err); }
}
export function orderChangeSlotsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (typeof req.query.date !== 'string') throw new AppError('VALIDATION_ERROR', 'Vui lòng chọn ngày đổi lịch.', 400);
    res.setHeader('Cache-Control', 'no-store, private');
    res.json({ data: getOrderChangeSlots(id(req.params.id), getAuthUser(req)!, req.query.date) });
  } catch (err) { next(err); }
}
export function createOrderChangeHandler(req: Request, res: Response, next: NextFunction) {
  try { res.setHeader('Cache-Control', 'no-store, private'); res.status(201).json({ data: createOrderChangeRequest(id(req.params.id), getAuthUser(req)!, req.body) }); } catch (err) { next(err); }
}
export function reviewOrderChangeHandler(req: Request, res: Response, next: NextFunction) {
  try { res.setHeader('Cache-Control', 'no-store, private'); res.json({ data: reviewOrderChangeRequest(id(req.params.id), id(req.params.requestId), getAuthUser(req)!, req.body) }); } catch (err) { next(err); }
}
