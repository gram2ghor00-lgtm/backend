import mongoose from "mongoose";

const marketingSettingsSchema = new mongoose.Schema({
    adAccountId: {
        type: String,
        trim: true,
        default: ""
    },
    metaAccessToken: {
        type: String,
        trim: true,
        default: ""
    },
    whatsappOwnerPhone: {
        type: String,
        trim: true,
        default: ""
    },
    whatsappEnabled: {
        type: Boolean,
        default: true
    },
    catalogEnabled: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

const MarketingSettingsModel = mongoose.model('MarketingSettings', marketingSettingsSchema);

export default MarketingSettingsModel;
