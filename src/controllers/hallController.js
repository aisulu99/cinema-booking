import * as s from "../services/hallService.js";

export const list = async (_req, res) => res.json(await s.listHalls());
export const get = async (req, res) => res.json(await s.getHall(req.params.id));
export const create = async (req, res) => res.status(201).json(await s.createHall(req.body));
export const update = async (req, res) => res.json(await s.updateHall(req.params.id, req.body));
export const remove = async (req, res) => { await s.deleteHall(req.params.id); res.status(204).end(); };
