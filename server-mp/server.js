import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createHmac, timingSafeEqual } from "node:crypto";
import { MercadoPagoConfig, Payment, Preference } from "mercadopago";

dotenv.config();

const app = express();
app.use(express.json());

const configuredFrontendUrl = (process.env.FRONTEND_URL || "https://merch-bts-store.onrender.com").trim();
const markdownFrontendUrl = configuredFrontendUrl.match(/^\[[^\]]+\]\((https?:\/\/[^)\s]+)\)$/);
const parsedFrontendUrl = new URL(markdownFrontendUrl ? markdownFrontendUrl[1] : configuredFrontendUrl);

if (parsedFrontendUrl.protocol !== "http:" && parsedFrontendUrl.protocol !== "https:") {
  throw new Error("FRONTEND_URL debe ser una URL HTTP o HTTPS válida.");
}

const frontendUrl = parsedFrontendUrl.origin;

app.use(cors({ origin: frontendUrl }));

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN
});
const paymentApi = new Payment(client);

const PRINTFUL_VARIANTS = {
  "BTS Youth Black Tee": {
    XS: 5756712987,
    S: 5756712988,
    M: 5756712989,
    L: 5756712990,
    XL: 5756712991
  },
  "Life Goes On Tee": {
    XS: 5756805358,
    S: 5756805359,
    M: 5756805360,
    L: 5756805361,
    XL: 5756805362
  },
  "ARMY Names Tee": {
    "2XS": 5757208178,
    XS: 5757208179,
    S: 5757208180,
    M: 5757208181,
    L: 5757208182,
    XL: 5757208183,
    "2XL": 5757208184,
    "3XL": 5757208185,
    "4XL": 5757208186,
    "5XL": 5757208187,
    "6XL": 5757208188
  },
  "ARMY Names Hoodie": {
    XS: 5758481268,
    S: 5758481269,
    M: 5758481270,
    L: 5758481271,
    XL: 5758481272,
    "2XL": 5758481273,
    "3XL": 5758481274
  }
};

function getPrintfulVariantId(title) {
  const match = title.match(/^(.*?) — Talle: (2XS|XS|S|M|L|XL|[2-6]XL)$/);
  return match ? PRINTFUL_VARIANTS[match[1]]?.[match[2]] : undefined;
}

app.get("/", (req, res) => {
  res.send("Backend de Fénix K-pop con Mercado Pago funcionando OK");
});

async function consultarPrintful(path) {
  const response = await fetch(`https://api.printful.com${path}`, {
    headers: {
      Authorization: `Bearer ${process.env.PRINTFUL_API_KEY}`
    },
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    throw new Error(`Printful respondió HTTP ${response.status}.`);
  }

  return response.json();
}

app.get("/printful-productos", async (req, res) => {
  if (!process.env.PRINTFUL_API_KEY) {
    return res.status(503).json({ error: "Printful no está configurado en el backend." });
  }

  try {
    res.json(await consultarPrintful("/store/products"));
  } catch (error) {
    console.error("Error consultando productos de Printful:", error?.message || error);
    res.status(502).json({ error: "No se pudieron obtener los productos de Printful." });
  }
});

app.get("/printful-productos/:id", async (req, res) => {
  if (!process.env.PRINTFUL_API_KEY) {
    return res.status(503).json({ error: "Printful no está configurado en el backend." });
  }

  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: "El ID del producto debe ser numérico." });
  }

  try {
    res.json(await consultarPrintful(`/store/products/${req.params.id}`));
  } catch (error) {
    console.error("Error consultando el producto de Printful:", error?.message || error);
    res.status(502).json({ error: "No se pudo obtener el producto de Printful." });
  }
});

app.post("/create-preference", async (req, res) => {
  try {
    const { items, payer, shipping } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "El carrito está vacío." });
    }

    const countryCode = typeof shipping?.country_code === "string"
      ? shipping.country_code.trim().toUpperCase()
      : "";
    const requiredShippingFields = ["address1", "city", "state_name", "zip", "phone"];

    if (
      requiredShippingFields.some((field) => typeof shipping?.[field] !== "string" || shipping[field].trim() === "") ||
      !/^[A-Z]{2}$/.test(countryCode)
    ) {
      return res.status(400).json({ error: "Completá todos los datos de envío obligatorios." });
    }

    const shippingDetails = {
      address1: shipping.address1.trim(),
      address2: typeof shipping.address2 === "string" ? shipping.address2.trim() : "",
      city: shipping.city.trim(),
      state_name: shipping.state_name.trim(),
      zip: shipping.zip.trim(),
      country_code: countryCode,
      phone: shipping.phone.trim()
    };

    const printfulItems = items.flatMap((item) => {
      const syncVariantId = getPrintfulVariantId(String(item.title));
      return syncVariantId
        ? [{ sync_variant_id: syncVariantId, quantity: Number(item.quantity) }]
        : [];
    });

    const preference = new Preference(client);

    const body = {
      items: items.map((item) => {
        const title = String(item.title);
        const printfulVariantId = getPrintfulVariantId(title);

        return {
          ...(printfulVariantId ? { id: String(printfulVariantId) } : {}),
          title,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          currency_id: "ARS"
        };
      }),
      payer: payer?.email ? {
        name: payer.name || "Cliente",
        email: payer.email
      } : undefined,
      metadata: {
        customer_name: payer?.name || "Cliente",
        customer_email: typeof payer?.email === "string" ? payer.email.trim() : "",
        shipping_address1: shippingDetails.address1,
        shipping_address2: shippingDetails.address2,
        shipping_city: shippingDetails.city,
        shipping_state_name: shippingDetails.state_name,
        shipping_zip: shippingDetails.zip,
        shipping_country_code: shippingDetails.country_code,
        shipping_phone: shippingDetails.phone,
        printful_items: JSON.stringify(printfulItems)
      },
      notification_url: "https://fenix-mp-backend.onrender.com/webhooks/mercadopago",
      back_urls: {
        success: `${frontendUrl}?pago=aprobado`,
        failure: `${frontendUrl}?pago=rechazado`,
        pending: `${frontendUrl}?pago=pendiente`
      }
    };

    const result = await preference.create({ body });

    res.json({
      id: result.id,
      init_point: result.init_point
    });
  } catch (error) {
    console.error("Error al crear preferencia:", error?.message || error);
    res.status(500).json({
      error: error?.message || "No se pudo iniciar el pago con Mercado Pago."
    });
  }
});

function getNotificationType(req) {
  return String(req.body?.type || req.body?.topic || req.query.type || req.query.topic || "").toLowerCase();
}

function getNotificationPaymentId(req) {
  return String(
    req.query["data.id"] ||
    req.query.data_id ||
    req.body?.data?.id ||
    req.query.id ||
    req.body?.id ||
    ""
  ).trim();
}

function verifyMercadoPagoSignature(req, paymentId) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  const signatureHeader = req.get("x-signature") || "";
  const requestId = req.get("x-request-id") || "";

  if (!secret || !signatureHeader || !requestId) return false;

  const signatureParts = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const [key, value] = part.trim().split("=");
      return [key, value];
    })
  );
  const timestamp = signatureParts.ts;
  const receivedSignature = signatureParts.v1;
  if (!timestamp || !receivedSignature || !/^[a-f\d]{64}$/i.test(receivedSignature)) return false;

  const dataId = String(req.query["data.id"] || req.query.data_id || paymentId).toLowerCase();
  const manifest = `id:${dataId};request-id:${requestId};ts:${timestamp};`;
  const expectedSignature = createHmac("sha256", secret).update(manifest).digest();
  const receivedSignatureBuffer = Buffer.from(receivedSignature, "hex");

  return expectedSignature.length === receivedSignatureBuffer.length &&
    timingSafeEqual(expectedSignature, receivedSignatureBuffer);
}

async function existeOrdenPrintful(externalId) {
  const response = await fetch(`https://api.printful.com/orders/@${encodeURIComponent(externalId)}`, {
    headers: {
      Authorization: `Bearer ${process.env.PRINTFUL_API_KEY}`
    },
    signal: AbortSignal.timeout(10000)
  });

  if (response.status === 404) return false;
  if (!response.ok) {
    throw new Error(`Printful respondió HTTP ${response.status} al buscar la orden.`);
  }

  return true;
}

async function crearOrdenPrintful(paymentId, metadata) {
  if (!process.env.PRINTFUL_API_KEY) {
    throw new Error("PRINTFUL_API_KEY no está configurado.");
  }

  const printfulItems = JSON.parse(metadata.printful_items || "[]");
  if (!Array.isArray(printfulItems) || printfulItems.length === 0) {
    console.info(`El pago ${paymentId} no contiene artículos mapeados a Printful.`);
    return;
  }

  const recipient = {
    name: metadata.customer_name,
    email: metadata.customer_email,
    address1: metadata.shipping_address1,
    address2: metadata.shipping_address2 || "",
    city: metadata.shipping_city,
    state_name: metadata.shipping_state_name,
    country_code: metadata.shipping_country_code,
    zip: metadata.shipping_zip,
    phone: metadata.shipping_phone
  };
  const requiredRecipientValues = [
    recipient.name,
    recipient.email,
    recipient.address1,
    recipient.city,
    recipient.state_name,
    recipient.country_code,
    recipient.zip,
    recipient.phone
  ];

  if (requiredRecipientValues.some((value) => typeof value !== "string" || value.trim() === "")) {
    throw new Error("Faltan datos de envío en los metadatos del pago.");
  }

  const items = printfulItems.map((item) => {
    const syncVariantId = Number(item.sync_variant_id);
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(syncVariantId) || syncVariantId <= 0 ||
      !Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new Error("El carrito del pago contiene una variante o cantidad inválida.");
    }

    return { sync_variant_id: syncVariantId, quantity };
  });
  const externalId = `mp-${paymentId}`;

  if (await existeOrdenPrintful(externalId)) {
    console.info(`La orden Printful ${externalId} ya existe; se omite el duplicado.`);
    return;
  }

  const response = await fetch("https://api.printful.com/orders", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.PRINTFUL_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      external_id: externalId,
      recipient,
      items,
      confirm: false
    }),
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    throw new Error(`Printful respondió HTTP ${response.status} al crear la orden.`);
  }

  console.info(`Se creó el borrador de Printful para el pago ${paymentId}.`);
}

const inFlightPayments = new Set();

app.post("/webhooks/mercadopago", (req, res) => {
  res.sendStatus(200);

  if (getNotificationType(req) !== "payment") return;

  const paymentId = getNotificationPaymentId(req);
  if (!/^\d+$/.test(paymentId)) {
    console.error("Notificación de Mercado Pago sin un ID de pago válido.");
    return;
  }

  if (!verifyMercadoPagoSignature(req, paymentId)) {
    console.error(`Firma inválida o MP_WEBHOOK_SECRET no configurado para el pago ${paymentId}.`);
    return;
  }

  if (inFlightPayments.has(paymentId)) return;
  inFlightPayments.add(paymentId);

  paymentApi.get({ id: paymentId })
    .then(async (payment) => {
      if (payment.status !== "approved") return;
      await crearOrdenPrintful(paymentId, payment.metadata || {});
    })
    .catch((error) => {
      console.error(`Error procesando el pago ${paymentId} para Printful:`, error?.message || error);
    })
    .finally(() => {
      inFlightPayments.delete(paymentId);
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});