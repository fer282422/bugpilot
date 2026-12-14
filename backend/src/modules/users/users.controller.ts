import type { RequestHandler } from 'express';
import { createUser, listUsers, updateUser } from './users.service';

export const listUsersController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await listUsers(req.query.active as boolean | undefined));
  } catch (error) {
    next(error);
  }
};

export const createUserController: RequestHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createUser(req.body));
  } catch (error) {
    next(error);
  }
};

export const updateUserController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await updateUser(req.user!, Number(req.params.id), req.body));
  } catch (error) {
    next(error);
  }
};
