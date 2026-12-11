import * as s from "../services/bookingService.js";

export const create = async (req, res) => res.status(201).json(await s.createBooking(req.user.id, req.body));
export const list = async (req, res) => res.json(await s.listBookings(req.user));
export const get = async (req, res) => res.json(await s.getBooking(req.params.id, req.user));
export const remove = async (req, res) => { await s.deleteBooking(req.params.id, req.user); res.status(204).end(); };
