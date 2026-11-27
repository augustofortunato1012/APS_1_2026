import type { RequestHandler } from 'express';

interface CrudOperations {
  list(): Promise<unknown>;
  get(id: string): Promise<unknown>;
  create(body: unknown): Promise<unknown>;
  update(id: string, body: unknown): Promise<unknown>;
  remove(id: string): Promise<void>;
}

export class CrudController {
  constructor(private readonly service: CrudOperations) {}
  list: RequestHandler = async (_req, res, next) => {
    try { res.json(await this.service.list()); } catch (error) { next(error); }
  };
  get: RequestHandler<{ id: string }> = async (req, res, next) => {
    try { res.json(await this.service.get(req.params.id)); } catch (error) { next(error); }
  };
  create: RequestHandler = async (req, res, next) => {
    try { res.status(201).json(await this.service.create(req.body)); } catch (error) { next(error); }
  };
  update: RequestHandler<{ id: string }> = async (req, res, next) => {
    try { res.json(await this.service.update(req.params.id, req.body)); } catch (error) { next(error); }
  };
  remove: RequestHandler<{ id: string }> = async (req, res, next) => {
    try {
      await this.service.remove(req.params.id);
      res.status(204).send();
    } catch (error) { next(error); }
  };
}
