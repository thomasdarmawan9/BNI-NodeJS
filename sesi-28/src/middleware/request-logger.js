export function requestLogger(logger) {
  return (req, res, next) => {
    const started = process.hrtime.bigint();
    res.once('finish', () => {
      logger.info({
        id: req.requestId, method: req.method,
        // Log pola route yang ditentukan server, bukan URL/parameter/query mentah.
        route: typeof req.route?.path === 'string' ? req.route.path : 'UNMATCHED',
        status: res.statusCode, ms: Number(process.hrtime.bigint() - started) / 1e6,
        ...(res.locals.errorCode ? { errorCode: res.locals.errorCode } : {}),
      });
    });
    next();
  };
}
