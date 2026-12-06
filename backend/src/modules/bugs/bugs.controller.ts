import type { RequestHandler } from 'express';
import {
  assignBug,
  changeBugStatus,
  createBug,
  getBug,
  listBugs,
  updateBug,
} from './bugs.service';

export const listBugsController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await listBugs(req.query as unknown as Parameters<typeof listBugs>[0]));
  } catch (error) {
    next(error);
  }
};

export const createBugController: RequestHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createBug(req.user!, req.body));
  } catch (error) {
    next(error);
  }
};

export const getBugController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await getBug(Number(req.params.id)));
  } catch (error) {
    next(error);
  }
};

export const updateBugController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await updateBug(req.user!, Number(req.params.id), req.body));
  } catch (error) {
    next(error);
  }
};

export const assignBugController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await assignBug(Number(req.params.id), req.body, req.user!));
  } catch (error) {
    next(error);
  }
};

export const changeBugStatusController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await changeBugStatus(req.user!, Number(req.params.id), req.body));
  } catch (error) {
    next(error);
  }
};
