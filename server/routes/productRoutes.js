import express from 'express';
import {
  getPublicProductBySlug,
  getPublicProducts,
  getPublicServices,
  getPublicSettings,
} from '../controllers/productController.js';

const router = express.Router();

router.get('/products', getPublicProducts);
router.get('/products/:slug', getPublicProductBySlug);
router.get('/services', getPublicServices);
router.get('/settings', getPublicSettings);

export default router;
