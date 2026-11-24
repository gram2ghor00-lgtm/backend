import { Router } from 'express';
import { getCatalogFeedXmlController } from '../controllers/marketing.controller.js';

const clientMarketingRouter = Router();

// Endpoint: /api/client/marketing/catalog.xml
clientMarketingRouter.get('/catalog.xml', getCatalogFeedXmlController);

export default clientMarketingRouter;
