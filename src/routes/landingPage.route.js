import { Router } from 'express';
import cloudinary_upload, { processAndUploadImages } from '../middlewares/uploadImage.js';
import {
    createLandingPageController,
    deleteLandingPageController,
    duplicateLandingPageController,
    getAllLandingPagesController,
    getLandingPageByIdController,
    updateLandingPageController,
    uploadLandingImageController
} from '../controllers/landingPage.controller.js';

const landingPageRouter = Router();

landingPageRouter.get('/get-all', getAllLandingPagesController);
landingPageRouter.post('/create', createLandingPageController);
landingPageRouter.post('/upload-image', cloudinary_upload.single('image'), processAndUploadImages, uploadLandingImageController);
landingPageRouter.get('/:id', getLandingPageByIdController);
landingPageRouter.put('/:id', updateLandingPageController);
landingPageRouter.post('/:id/duplicate', duplicateLandingPageController);
landingPageRouter.delete('/:id', deleteLandingPageController);

export default landingPageRouter;
