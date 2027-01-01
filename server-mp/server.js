import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { MercadoPagoConfig, Preference } from "mercadopago";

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
  }
};

function getPrintfulVariantId(title) {
  const match = title.match(/^(.*?) — Talle: (XS|S|M|L|XL)$/);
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
        shipping_address1: shippingDetails.address1,
        shipping_address2: shippingDetails.address2,
        shipping_city: shippingDetails.city,
        shipping_state_name: shippingDetails.state_name,
        shipping_zip: shippingDetails.zip,
        shipping_country_code: shippingDetails.country_code,
        shipping_phone: shippingDetails.phone
      },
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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});