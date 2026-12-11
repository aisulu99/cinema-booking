import * as auth from "../services/authService.js";

export const register = async (req, res) => res.status(201).json(await auth.register(req.body));
export const login = async (req, res) => res.status(200).json(await auth.login(req.body));
export const me = (req, res) => res.json(req.user);
