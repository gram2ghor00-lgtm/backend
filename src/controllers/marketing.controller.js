import MarketingSettingsModel from "../models/marketingSettings.model.js";
import ProductModel from "../models/product.model.js";

// Helper to escape XML special characters
const escapeXml = (unsafe) => {
    if (!unsafe) return "";
    return String(unsafe)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
};

// Admin: Get marketing settings
export const getMarketingSettingsController = async (req, res) => {
    try {
        let settings = await MarketingSettingsModel.findOne();
        if (!settings) {
            settings = {
                adAccountId: "",
                metaAccessToken: "",
                whatsappOwnerPhone: "8801822858380",
                whatsappEnabled: true,
                catalogEnabled: true
            };
        }

        // Mask token for privacy if present
        const maskedToken = settings.metaAccessToken 
            ? `${settings.metaAccessToken.slice(0, 6)}...${settings.metaAccessToken.slice(-4)}`
            : "";

        return res.json({
            data: {
                adAccountId: settings.adAccountId || "",
                hasMetaToken: Boolean(settings.metaAccessToken),
                maskedToken: maskedToken,
                whatsappOwnerPhone: settings.whatsappOwnerPhone || "8801822858380",
                whatsappEnabled: Boolean(settings.whatsappEnabled),
                catalogEnabled: Boolean(settings.catalogEnabled)
            },
            error: false,
            success: true
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }
};

// Admin: Save or update marketing settings
export const saveMarketingSettingsController = async (req, res) => {
    try {
        const { adAccountId, metaAccessToken, whatsappOwnerPhone, whatsappEnabled, catalogEnabled } = req.body;

        const updateData = {
            adAccountId: (adAccountId || "").trim().replace(/^act_/, ""),
            whatsappOwnerPhone: (whatsappOwnerPhone || "").trim(),
            whatsappEnabled: whatsappEnabled !== undefined ? Boolean(whatsappEnabled) : true,
            catalogEnabled: catalogEnabled !== undefined ? Boolean(catalogEnabled) : true
        };

        // Only update token if a new one was provided
        if (metaAccessToken && metaAccessToken.trim() && !metaAccessToken.includes("...")) {
            updateData.metaAccessToken = metaAccessToken.trim();
        }

        const settings = await MarketingSettingsModel.findOneAndUpdate(
            {},
            { $set: updateData },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        return res.json({
            message: "Marketing & Meta settings saved successfully",
            data: {
                adAccountId: settings.adAccountId,
                hasMetaToken: Boolean(settings.metaAccessToken),
                whatsappOwnerPhone: settings.whatsappOwnerPhone,
                whatsappEnabled: settings.whatsappEnabled,
                catalogEnabled: settings.catalogEnabled
            },
            error: false,
            success: true
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }
};

// Admin: Fetch live Meta Ads Performance / Insights
export const getMetaAdsInsightsController = async (req, res) => {
    try {
        const { range = "last_7d" } = req.query;
        const settings = await MarketingSettingsModel.findOne();

        // If credentials are not set, return realistic demo preview data
        if (!settings?.adAccountId || !settings?.metaAccessToken) {
            return res.json({
                isDemo: true,
                message: "Showing preview data. Connect your Meta Ad Account to see live insights.",
                data: {
                    overview: {
                        spend: 18450,
                        purchases: 46,
                        purchaseValue: 82400,
                        roas: 4.47,
                        cpa: 401.08,
                        impressions: 124500,
                        clicks: 3820,
                        ctr: 3.07,
                        cpc: 4.83
                    },
                    campaigns: [
                        {
                            id: "cmp_1",
                            name: "Ghee & Honey Conversions - Dhaka Metro",
                            status: "ACTIVE",
                            spend: 8500,
                            purchases: 24,
                            purchaseValue: 43200,
                            roas: 5.08,
                            cpa: 354.16
                        },
                        {
                            id: "cmp_2",
                            name: "Organic Mustard Oil Retargeting (Catalog DPA)",
                            status: "ACTIVE",
                            spend: 5200,
                            purchases: 14,
                            purchaseValue: 24500,
                            roas: 4.71,
                            cpa: 371.42
                        },
                        {
                            id: "cmp_3",
                            name: "New Arrivals - Spice & Aachar Awareness",
                            status: "ACTIVE",
                            spend: 4750,
                            purchases: 8,
                            purchaseValue: 14700,
                            roas: 3.09,
                            cpa: 593.75
                        }
                    ]
                },
                error: false,
                success: true
            });
        }

        // Live API call to Meta Marketing Graph API
        const cleanAccountId = settings.adAccountId.replace(/^act_/, "");
        const validPresetMap = {
            today: "today",
            yesterday: "yesterday",
            last_7d: "last_7d",
            last_30d: "last_30d",
            maximum: "maximum"
        };
        const datePreset = validPresetMap[range] || "last_7d";

        const fields = "spend,impressions,clicks,cpc,ctr,actions,action_values";
        const metaUrl = `https://graph.facebook.com/v21.0/act_${cleanAccountId}/insights?date_preset=${datePreset}&fields=${fields}&access_token=${settings.metaAccessToken}`;

        const response = await fetch(metaUrl);
        const metaData = await response.json();

        if (metaData.error) {
            return res.status(400).json({
                message: metaData.error.message || "Meta API error",
                metaError: metaData.error,
                error: true,
                success: false
            });
        }

        const insight = metaData.data?.[0] || {};
        const spend = parseFloat(insight.spend || 0);
        const impressions = parseInt(insight.impressions || 0);
        const clicks = parseInt(insight.clicks || 0);
        const ctr = parseFloat(insight.ctr || 0);
        const cpc = parseFloat(insight.cpc || 0);

        const actions = insight.actions || [];
        const actionValues = insight.action_values || [];

        const purchasesItem = actions.find(a => a.action_type === 'purchase' || a.action_type === 'omni_purchase');
        const purchases = purchasesItem ? parseInt(purchasesItem.value || 0) : 0;

        const purchaseValueItem = actionValues.find(a => a.action_type === 'purchase' || a.action_type === 'omni_purchase');
        const purchaseValue = purchaseValueItem ? parseFloat(purchaseValueItem.value || 0) : 0;

        const roas = spend > 0 ? Number((purchaseValue / spend).toFixed(2)) : 0;
        const cpa = purchases > 0 ? Number((spend / purchases).toFixed(2)) : 0;

        // Fetch campaign list breakdown
        const campaignsUrl = `https://graph.facebook.com/v21.0/act_${cleanAccountId}/campaigns?fields=name,status,insights.date_preset(${datePreset}){spend,actions,action_values}&access_token=${settings.metaAccessToken}&limit=10`;
        const campRes = await fetch(campaignsUrl);
        const campData = await campRes.json();

        const campaigns = (campData.data || []).map(c => {
            const cInsight = c.insights?.data?.[0] || {};
            const cSpend = parseFloat(cInsight.spend || 0);
            const cPurchasesItem = (cInsight.actions || []).find(a => a.action_type === 'purchase' || a.action_type === 'omni_purchase');
            const cPurchases = cPurchasesItem ? parseInt(cPurchasesItem.value || 0) : 0;
            const cValItem = (cInsight.action_values || []).find(a => a.action_type === 'purchase' || a.action_type === 'omni_purchase');
            const cVal = cValItem ? parseFloat(cValItem.value || 0) : 0;

            return {
                id: c.id,
                name: c.name,
                status: c.status,
                spend: cSpend,
                purchases: cPurchases,
                purchaseValue: cVal,
                roas: cSpend > 0 ? Number((cVal / cSpend).toFixed(2)) : 0,
                cpa: cPurchases > 0 ? Number((cSpend / cPurchases).toFixed(2)) : 0
            };
        });

        return res.json({
            isDemo: false,
            data: {
                overview: {
                    spend,
                    purchases,
                    purchaseValue,
                    roas,
                    cpa,
                    impressions,
                    clicks,
                    ctr,
                    cpc
                },
                campaigns
            },
            error: false,
            success: true
        });

    } catch (error) {
        return res.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }
};

// Public Endpoint: Generate standard XML product feed for Meta Commerce Manager
export const getCatalogFeedXmlController = async (req, res) => {
    try {
        const products = await ProductModel.find().populate("category");

        let xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Gram2Ghor - Organic Products Catalog</title>
    <link>https://gram2ghor.com</link>
    <description>Collections of authentic organic food products delivered from village to your home</description>
`;

        for (const product of products) {
            const pId = String(product._id);
            const title = escapeXml(product.firstName || "Gram2Ghor Organic Product");
            const desc = escapeXml(product.description || `${title} from Gram2Ghor`);
            const link = `https://gram2ghor.com/product/${pId}`;
            const imageLink = escapeXml(product.cover_image || "https://gram2ghor.com/logo.png");
            const categoryName = escapeXml(product.category?.category_name || "Organic Food");

            // Base weight & price
            const baseWeight = product.weights?.[0];
            const originalPrice = baseWeight?.price || 100;
            const discount = baseWeight?.discountPercent || 0;
            const salePrice = discount > 0 ? (originalPrice - ((originalPrice * discount) / 100)) : originalPrice;
            const inStock = (baseWeight?.stock === undefined || baseWeight.stock > 0) ? "in stock" : "out of stock";

            xml += `    <item>
      <g:id>${pId}</g:id>
      <g:title>${title}</g:title>
      <g:description>${desc}</g:description>
      <g:link>${link}</g:link>
      <g:image_link>${imageLink}</g:image_link>
      <g:brand>Gram2Ghor</g:brand>
      <g:condition>new</g:condition>
      <g:availability>${inStock}</g:availability>
      <g:price>${originalPrice} BDT</g:price>
      <g:sale_price>${salePrice} BDT</g:sale_price>
      <g:product_type>${categoryName}</g:product_type>
      <g:google_product_category>Food, Beverages &amp; Tobacco &gt; Food Items</g:google_product_category>
    </item>
`;
        }

        xml += `  </channel>
</rss>`;

        res.set("Content-Type", "application/xml; charset=utf-8");
        return res.send(xml);

    } catch (error) {
        return res.status(500).json({
            message: "Failed to generate catalog feed: " + (error.message || error),
            error: true,
            success: false
        });
    }
};
