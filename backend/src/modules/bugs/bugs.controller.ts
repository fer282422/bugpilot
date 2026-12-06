import type { RequestHandler } from 'express';
import { createBug, getBug, listBugs } from './bugs.service';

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
