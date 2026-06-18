import { Router } from 'express';
import { fetchOpenLibraryCover, normaliseCoverRequest } from '../services/cover.service.js';

const router = Router();

router.get('/media/covers/:key/:value/:size.jpg', async (req, res, next) => {
  const cover = normaliseCoverRequest(req.params.key, req.params.value, req.params.size);
  if (!cover) return res.status(404).end();

  try {
    const image = await fetchOpenLibraryCover(cover);
    if (!image) return res.status(404).end();

    res.set({
      'Content-Type': image.contentType,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'Cross-Origin-Resource-Policy': 'same-origin',
    });
    if (image.etag) res.set('ETag', image.etag);
    if (image.lastModified) res.set('Last-Modified', image.lastModified);
    return res.send(image.body);
  } catch (error) {
    if (error.code === 'ECONNABORTED' || error.code === 'ENOTFOUND') {
      return res.status(503).end();
    }
    return next(error);
  }
});

export default router;
