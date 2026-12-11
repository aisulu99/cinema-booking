import * as s from "../services/sessionService.js";

export const list = async (req, res) => res.json(await s.listSessions(req.query));
export const get = async (req, res) => res.json(await s.getSession(req.params.id));
export const create = async (req, res) => res.status(201).json(await s.createSession(req.body));
export const update = async (req, res) => res.json(await s.updateSession(req.params.id, req.body));
export const remove = async (req, res) => { await s.deleteSession(req.params.id); res.status(204).end(); };
