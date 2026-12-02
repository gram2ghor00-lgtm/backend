import mongoose from "mongoose";
import LandingPageModel, { SECTION_TYPES } from "../models/landingPage.model.js";
import ProductModel from "../models/product.model.js";
import OrderModel from "../models/order.model.js";

const DELIVERY_CHARGES = {
    inside_dhaka: 70,
    outside_dhaka: 100,
    outside_bangladesh: 130
};

const PRODUCT_FIELDS = 'firstName lastName cover_image weights';

const ok = (res, data, message = "Success") =>
    res.json({ message, data, success: true, error: false });

const fail = (res, status, message) =>
    res.status(status).json({ message, success: false, error: true });

const normalizeSlug = (value = "") =>
    String(value)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

// Keep only the fields an admin may set; ignore views/orderCount/_id etc.
const pickPageFields = (body = {}) => {
    const out = {};
    if (body.title !== undefined) out.title = String(body.title).trim();
    if (body.slug !== undefined) out.slug = normalizeSlug(body.slug);
    if (body.isPublished !== undefined) out.isPublished = !!body.isPublished;
    if (body.metaTitle !== undefined) out.metaTitle = String(body.metaTitle);
    if (body.metaDescription !== undefined) out.metaDescription = String(body.metaDescription);
    if (body.ogImage !== undefined) out.ogImage = String(body.ogImage);
    if (body.freeDelivery !== undefined) out.freeDelivery = !!body.freeDelivery;
    if (body.theme && typeof body.theme === 'object') {
        out.theme = {
            primaryColor: body.theme.primaryColor || "#059669",
            backgroundColor: body.theme.backgroundColor || "#ffffff",
            textColor: body.theme.textColor || "#1f2937"
        };
    }
    if (Array.isArray(body.products)) {
        out.products = body.products
            .map(p => (typeof p === 'object' && p !== null ? p._id : p))
            .filter(id => mongoose.isValidObjectId(id));
    }
    if (Array.isArray(body.sections)) {
        out.sections = body.sections
            .filter(s => s && SECTION_TYPES.includes(s.type))
            .map(s => ({ type: s.type, data: s.data && typeof s.data === 'object' ? s.data : {} }));
    }
    return out;
};

const DEFAULT_SECTIONS = [
    {
        type: 'hero',
        data: {
            heading: 'আপনার অফারের শিরোনাম লিখুন',
            subheading: 'পণ্যের সংক্ষিপ্ত বর্ণনা এখানে লিখুন',
            image: '',
            buttonText: 'এখনই অর্ডার করুন'
        }
    },
    {
        type: 'features',
        data: {
            heading: 'কেন আমাদের পণ্য নিবেন?',
            items: ['১০০% খাঁটি ও প্রাকৃতিক', 'সারা দেশে হোম ডেলিভারি', 'পণ্য হাতে পেয়ে মূল্য পরিশোধ']
        }
    },
    {
        type: 'orderForm',
        data: {
            heading: 'অর্ডার করতে নিচের ফর্মটি পূরণ করুন',
            buttonText: 'অর্ডার কনফার্ম করুন'
        }
    }
];

/* ---------------- Admin ---------------- */

export const getAllLandingPagesController = async (req, res) => {
    try {
        const pages = await LandingPageModel.find()
            .select('title slug isPublished views orderCount updatedAt createdAt')
            .sort({ updatedAt: -1 });
        return ok(res, pages);
    } catch (error) {
        return fail(res, 500, error.message);
    }
};

export const getLandingPageByIdController = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) return fail(res, 400, "Invalid id");
        const page = await LandingPageModel.findById(id).populate('products', PRODUCT_FIELDS);
        if (!page) return fail(res, 404, "Landing page not found");
        return ok(res, page);
    } catch (error) {
        return fail(res, 500, error.message);
    }
};

export const createLandingPageController = async (req, res) => {
    try {
        const fields = pickPageFields(req.body);
        if (!fields.title) return fail(res, 400, "Title is required");
        if (!fields.slug) fields.slug = normalizeSlug(fields.title) || `offer-${Date.now().toString(36)}`;

        if (await LandingPageModel.exists({ slug: fields.slug })) {
            return fail(res, 409, "This URL (slug) is already used by another landing page");
        }
        if (!fields.sections) fields.sections = DEFAULT_SECTIONS;

        const page = await LandingPageModel.create(fields);
        return ok(res, page, "Landing page created");
    } catch (error) {
        return fail(res, 500, error.message);
    }
};

export const updateLandingPageController = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) return fail(res, 400, "Invalid id");

        const fields = pickPageFields(req.body);
        if (fields.title === '') return fail(res, 400, "Title is required");
        if (fields.slug !== undefined) {
            if (!fields.slug) return fail(res, 400, "URL (slug) is required");
            if (await LandingPageModel.exists({ slug: fields.slug, _id: { $ne: id } })) {
                return fail(res, 409, "This URL (slug) is already used by another landing page");
            }
        }

        const page = await LandingPageModel.findByIdAndUpdate(id, { $set: fields }, { new: true })
            .populate('products', PRODUCT_FIELDS);
        if (!page) return fail(res, 404, "Landing page not found");
        return ok(res, page, "Landing page saved");
    } catch (error) {
        return fail(res, 500, error.message);
    }
};

export const duplicateLandingPageController = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) return fail(res, 400, "Invalid id");
        const src = await LandingPageModel.findById(id).lean();
        if (!src) return fail(res, 404, "Landing page not found");

        let slug = `${src.slug}-copy`;
        let n = 2;
        while (await LandingPageModel.exists({ slug })) slug = `${src.slug}-copy-${n++}`;

        const { _id, createdAt, updatedAt, __v, views, orderCount, ...rest } = src;
        const page = await LandingPageModel.create({
            ...rest,
            title: `${src.title} (Copy)`,
            slug,
            isPublished: false,
            sections: (src.sections || []).map(({ type, data }) => ({ type, data }))
        });
        return ok(res, page, "Landing page duplicated");
    } catch (error) {
        return fail(res, 500, error.message);
    }
};

export const deleteLandingPageController = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) return fail(res, 400, "Invalid id");
        await LandingPageModel.deleteOne({ _id: id });
        return ok(res, null, "Landing page deleted");
    } catch (error) {
        return fail(res, 500, error.message);
    }
};

export const uploadLandingImageController = async (req, res) => {
    if (!req.file?.path) return fail(res, 400, "Please upload an image");
    return ok(res, { url: req.file.path }, "Image uploaded");
};

/* ---------------- Client (public) ---------------- */

export const getPublicLandingPageController = async (req, res) => {
    try {
        const slug = normalizeSlug(req.params.slug);
        const page = await LandingPageModel.findOne({ slug, isPublished: true })
            .select('-views -orderCount')
            .populate('products', PRODUCT_FIELDS);
        if (!page) return fail(res, 404, "Page not found");
        return ok(res, page);
    } catch (error) {
        return fail(res, 500, error.message);
    }
};

export const trackLandingViewController = async (req, res) => {
    try {
        const slug = normalizeSlug(req.params.slug);
        await LandingPageModel.updateOne({ slug, isPublished: true }, { $inc: { views: 1 } });
        return ok(res, null);
    } catch (error) {
        return fail(res, 500, error.message);
    }
};

// Order placed directly from a landing page (no cart). Prices are always taken from the DB.
export const createLandingOrderController = async (req, res) => {
    try {
        const slug = normalizeSlug(req.params.slug);
        const {
            customerName,
            customerPhone,
            customerEmail = '',
            shippingAddress,
            deliveryArea = 'inside_dhaka',
            notes = '',
            items = []
        } = req.body;

        if (!customerName || !customerPhone || !shippingAddress) {
            return fail(res, 400, "Please provide name, phone and address");
        }
        if (!Array.isArray(items) || items.length === 0) {
            return fail(res, 400, "Please select at least one product");
        }

        const page = await LandingPageModel.findOne({ slug, isPublished: true });
        if (!page) return fail(res, 404, "Page not found");

        const allowedIds = new Set(page.products.map(id => String(id)));
        const orderItems = [];

        for (const raw of items) {
            const productId = String(raw.productId || '');
            const weightIndex = Number.parseInt(raw.weightIndex, 10) || 0;
            const quantity = Math.max(1, Math.min(100, Number.parseInt(raw.quantity, 10) || 1));

            if (!allowedIds.has(productId)) return fail(res, 400, "Invalid product selected");

            const product = await ProductModel.findById(productId);
            const variant = product?.weights?.[weightIndex];
            if (!product || !variant) return fail(res, 400, "Selected product is not available");
            if ((variant.stock || 0) < quantity) {
                return fail(res, 400, `${product.firstName} ${variant.weight} — stock not available`);
            }

            const unitPrice = Math.round(variant.price - (variant.price * (variant.discountPercent || 0) / 100));
            orderItems.push({
                productId,
                productName: `${product.firstName} ${product.lastName || ''}`.trim(),
                productImage: variant.images?.[0] || product.cover_image || '',
                quantity,
                weight: variant.weight,
                weightIndex,
                price: unitPrice,
                totalPrice: unitPrice * quantity
            });
        }

        const subtotal = orderItems.reduce((sum, i) => sum + i.totalPrice, 0);
        const deliveryCharge = page.freeDelivery ? 0 : (DELIVERY_CHARGES[deliveryArea] ?? 70);

        const timestamp = Date.now().toString(36).toUpperCase();
        const random = Math.random().toString(36).substring(2, 7).toUpperCase();
        const orderId = `GG-${timestamp}${random}`;
        const guestId = req.headers['guest-id'] || `lp_${Date.now()}`;

        const order = await OrderModel.create({
            orderId,
            guestId,
            customerName,
            customerPhone,
            customerEmail,
            shippingAddress,
            city: deliveryArea,
            items: orderItems,
            subtotal,
            deliveryCharge,
            totalAmount: subtotal + deliveryCharge,
            paymentMethod: 'cash_on_delivery',
            notes: notes ? `${notes}\n[Landing page: /lp/${slug}]` : `[Landing page: /lp/${slug}]`,
            source: `landing:${slug}`
        });

        for (const item of orderItems) {
            await ProductModel.updateOne(
                { _id: item.productId },
                { $inc: { [`weights.${item.weightIndex}.stock`]: -item.quantity } }
            );
        }
        await LandingPageModel.updateOne({ _id: page._id }, { $inc: { orderCount: 1 } });

        return ok(res, order, "Order placed successfully");
    } catch (error) {
        console.error('Landing order error:', error);
        return fail(res, 500, error.message);
    }
};
