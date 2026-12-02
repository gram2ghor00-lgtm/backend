import { Router } from 'express';
import {
    createLandingOrderController,
    getPublicLandingPageController,
    trackLandingViewController
} from '../controllers/landingPage.controller.js';

const clientLandingPageRouter = Router();

clientLandingPageRouter.get('/:slug', getPublicLandingPageController);
clientLandingPageRouter.post('/:slug/view', trackLandingViewController);
clientLandingPageRouter.post('/:slug/order', createLandingOrderController);

export default clientLandingPageRouter;
