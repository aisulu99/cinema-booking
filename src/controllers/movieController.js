import * as s from "../services/movieService.js";

export const list = async (req, res) => res.json(await s.listMovies(req.query));
export const get = async (req, res) => res.json(await s.getMovie(req.params.id));
export const create = async (req, res) => res.status(201).json(await s.createMovie(req.body));
export const update = async (req, res) => res.json(await s.updateMovie(req.params.id, req.body));
export const remove = async (req, res) => { await s.deleteMovie(req.params.id); res.status(204).end(); };
