import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { MercadoPagoConfig, Preference } from "mercadopago";

dotenv.config();

const app = express();
app.use(express.json());

app.use(cors({
  origin: process.env.FRONTEND_URL || "*"
}));

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN
});

app.get("/", (req, res) => {
  res.send("Backend de Fénix K-pop con Mercado Pago funcionando OK");
});

app.post("/create-preference", async (req, res) => {
  try {
    const { items, payer } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "El carrito está vacío." });
    }

    const frontendUrl = (process.env.FRONTEND_URL || "https://merch-bts-store.onrender.com").replace(/\/$/, "");
    const preference = new Preference(client);

    const body = {
      items: items.map((item) => ({
        title: String(item.title),
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
        currency_id: "ARS"
      })),
      payer: payer?.email ? {
        name: payer.name || "Cliente",
        email: payer.email
      } : undefined,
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