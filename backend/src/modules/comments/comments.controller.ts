import type { RequestHandler } from 'express';
import { createComment, listComments } from './comments.service';

export const listCommentsController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await listComments(Number(req.params.id)));
  } catch (error) {
    next(error);
  }
};

export const createCommentController: RequestHandler = async (req, res, next) => {
  try {
    res.status(201).json(await createComment(Number(req.params.id), req.user!.id, req.body));
  } catch (error) {
    next(error);
  }
};
