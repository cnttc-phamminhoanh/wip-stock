import 'dotenv/config';
import cors from 'cors';
import express from 'express';

import {
  getAsOf,
  getLots,
  getStyleDetail,
  getSummary,
  updateRemark,
  WIP_REMARK_MAX,
} from './wip.service.js';

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

const fail = (res, status, code, message) => res.status(status).json({ error: { code, message } });

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/health/db', async (_req, res, next) => {
  try {
    const asOf = await getAsOf();
    res.json({ ok: true, asOf });
  } catch (error) {
    next(error);
  }
});

app.get('/api/wip/summary', async (req, res, next) => {
  try {
    const audit = String(req.query.audit || 'false') === 'true';
    res.json(await getSummary(audit));
  } catch (error) {
    next(error);
  }
});

app.get('/api/wip/lots', async (req, res, next) => {
  try {
    const audit = String(req.query.audit || 'false') === 'true';
    const level = req.query.level === undefined ? undefined : Number(req.query.level);
    if (level !== undefined &&
    (!Number.isInteger(level) || level < 0 || level > 3)) {
      fail(res, 400, 'VALIDATION', 'level must be an integer between 0 and 3');
      return;
    }
    res.json(await getLots({ level, q: req.query.q, audit }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/wip/styles/:style', async (req, res, next) => {
  try {
    const wo = req.query.wo || null;
    res.json(await getStyleDetail(req.params.style, wo));
  } catch (error) {
    next(error);
  }
});


app.patch('/api/wip/remark', async (req, res, next) => {
  try {
    const { wo, process, remark, user } = req.body || {};
    if ([wo, process, user].some(value => typeof value !== 'string' || !value.trim()) ||
        typeof remark !== 'string' || remark.length > WIP_REMARK_MAX ||
        wo.length > 100 || process.length > 100 || user.length > 100) {
      return fail(res, 400, 'VALIDATION', `WO, Process and User are required; remark must be at most ${WIP_REMARK_MAX} characters.`);
    }
    res.json(await updateRemark({ wo: wo.trim(), process: process.trim(), remark: remark.trim(), user: user.trim() }));
  } catch (error) {
    next(error);
  }
});

// Other report endpoints remain read-only.
app.use('/api/wip', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  return fail(res, 405, 'READ_ONLY', 'This BI dashboard is read-only.');
});

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  if (status >= 500) {
    console.error('[wip]', error);
  }
  res.status(status).json({
    error: {
      code: error.code || 'INTERNAL',
      message: status >= 500 ? 'Database query failed. Check the SQL Server connection.' : error.message,
    },
  });
});

app.listen(port, '127.0.0.1', () => {
  console.log(`[wip] API listening on http://localhost:${port}`);
});
