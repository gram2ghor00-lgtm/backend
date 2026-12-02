import mongoose from "mongoose";

export const SECTION_TYPES = [
    'hero', 'text', 'image', 'gallery', 'video', 'features',
    'testimonials', 'faq', 'cta', 'countdown', 'orderForm'
];

const sectionSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: SECTION_TYPES,
        required: true
    },
    // Free-form per-type content (headings, images, items...). Shape is defined by the admin builder.
    data: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, { _id: true, minimize: false });

const landingPageSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    slug: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    isPublished: {
        type: Boolean,
        default: false
    },
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    ogImage: { type: String, default: "" },
    theme: {
        primaryColor: { type: String, default: "#059669" },
        backgroundColor: { type: String, default: "#ffffff" },
        textColor: { type: String, default: "#1f2937" }
    },
    // Products that can be ordered from this page's order form
    products: [{
        type: mongoose.Schema.ObjectId,
        ref: 'product'
    }],
    freeDelivery: {
        type: Boolean,
        default: false
    },
    sections: [sectionSchema],
    views: {
        type: Number,
        default: 0
    },
    orderCount: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true,
    minimize: false
});

const LandingPageModel = mongoose.model('landingPage', landingPageSchema);

export default LandingPageModel;
