export function createTransfersController(service) {
  return {
    async create(req, res) {
      const result = await service.transfer(req.valid);
      res.status(201).json({ data: result, requestId: req.requestId });
    },
    async list(req, res) { res.json({ data: await service.list(), requestId: req.requestId }); },
  };
}
