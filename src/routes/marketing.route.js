import { Router } from 'express';
import { 
    getMarketingSettingsController, 
    saveMarketingSettingsController, 
    getMetaAdsInsightsController 
} from '../controllers/marketing.controller.js';

const marketingRouter = Router();

marketingRouter.get('/get-settings', getMarketingSettingsController);
marketingRouter.post('/save-settings', saveMarketingSettingsController);
marketingRouter.get('/insights', getMetaAdsInsightsController);

export default marketingRouter;
