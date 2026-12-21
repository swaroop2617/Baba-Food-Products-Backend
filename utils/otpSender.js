import nodemailer from "nodemailer";

export const normalizePhone = (raw = "") => {
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
};

const createSmtpTransporter = (portOverride = null) => {
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "");
  if (!user || !pass) return null;

  const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const port = portOverride || Number(process.env.SMTP_PORT || 587);
  const secure = portOverride ? portOverride === 465 : process.env.SMTP_SECURE === "true" || port === 465;

  return {
    user,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure,
      family: 4,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: { user, pass }
    })
  };
};

const sendViaHttpsIfConfigured = async ({ to, replyTo, subject, text, html }) => {
  const webhookUrl = (process.env.MAIL_WEBHOOK_URL || "").trim();
  if (webhookUrl) {
    const resp = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, replyTo, subject, text, html })
    });
    if (!resp.ok) {
      throw new Error(`MAIL_WEBHOOK_URL HTTP ${resp.status}`);
    }
    return { messageId: "https-webhook" };
  }

  const brevoKey = (process.env.BREVO_API_KEY || "").trim();
  const senderEmail = (process.env.SMTP_USER || "").trim();
  if (brevoKey && senderEmail) {
    const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api-key": brevoKey,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        sender: { name: "Baba Food Products", email: senderEmail },
        to: [{ email: to }],
        replyTo: replyTo ? { email: replyTo } : undefined,
        subject,
        htmlContent: html,
        textContent: text
      })
    });
    if (!resp.ok) {
      const body = await resp.text().catch(() => "");
      throw new Error(`Brevo API ${resp.status}: ${body}`);
    }
    const data = await resp.json().catch(() => ({}));
    return { messageId: data.messageId || "brevo-api" };
  }

  return null;
};

const deliverMail = async (mailOptions) => {
  const httpsRes = await sendViaHttpsIfConfigured(mailOptions);
  if (httpsRes) return httpsRes;

  const primary = createSmtpTransporter();
  if (!primary) {
    throw new Error("Email service is not configured (missing SMTP_USER / SMTP_PASS or MAIL_WEBHOOK_URL).");
  }

  try {
    return await primary.transporter.sendMail({
      from: mailOptions.from || `"Baba Food Products" <${primary.user}>`,
      ...mailOptions
    });
  } catch (err) {
    // If default port 587 fails/times out on cloud host, retry 465 SSL over IPv4
    if (!process.env.SMTP_HOST && !process.env.SMTP_PORT) {
      const fallback = createSmtpTransporter(465);
      return await fallback.transporter.sendMail({
        from: mailOptions.from || `"Baba Food Products" <${fallback.user}>`,
        ...mailOptions
      });
    }
    throw err;
  }
};

const isMailConfigured = () => {
  return Boolean(
    (process.env.MAIL_WEBHOOK_URL || "").trim() ||
    ((process.env.BREVO_API_KEY || "").trim() && (process.env.SMTP_USER || "").trim()) ||
    ((process.env.SMTP_USER || "").trim() && (process.env.SMTP_PASS || "").trim())
  );
};

export const sendEmailOtp = async ({ email, otp }) => {
  if (!isMailConfigured()) {
    return { sent: false, error: "Email service is not configured (missing SMTP_USER / SMTP_PASS)." };
  }

  try {
    await deliverMail({
      to: email,
      subject: `${otp} is your Baba Food Products verification OTP`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; border: 1px solid #f3e8d2; border-radius: 12px; padding: 24px; background: #fffdf8;">
          <h2 style="color: #5C2314; margin: 0 0 8px;">Baba Food Products</h2>
          <p style="color: #444; font-size: 14px;">Use this 6-digit OTP to verify your email and complete your registration:</p>
          <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #7A2E1B; background: #FFF8EC; border: 1px dashed #D97706; border-radius: 8px; text-align: center; padding: 14px; margin: 16px 0;">
            ${otp}
          </div>
          <p style="color: #666; font-size: 12px;">This OTP expires in 5 minutes. Do not share it with anyone.</p>
        </div>
      `
    });

    return { sent: true };
  } catch (err) {
    console.error("[MAIL ERROR] OTP:", err.message);
    return { sent: false, error: err.message };
  }
};

const formatOrderItemRowHtml = (item) => {
  const isCombo = String(item?.size || "").startsWith("Combo:");
  const qty = Number(item?.quantity || 1);
  const lineTotal = Number(item?.price || 0) * qty;

  if (!isCombo) {
    return `
      <tr>
        <td style="padding: 10px 8px; border-bottom: 1px solid #f3e8d2; font-size: 13px; color: #2C1810;">
          <strong>${item?.name || "Item"}</strong><br/>
          <span style="font-size: 11px; color: #6b7280;">Pack: ${item?.size || "-"} &bull; Qty: ${qty}</span>
        </td>
        <td style="padding: 10px 8px; border-bottom: 1px solid #f3e8d2; text-align: right; font-size: 13px; font-weight: bold; color: #5C2314;">
          &#8377;${lineTotal}
        </td>
      </tr>
    `;
  }

  const comboRaw = String(item.size).replace(/^Combo:\s*/, "").split("|")[0].trim();
  const colonIdx = comboRaw.indexOf(":");
  const comboHeader = colonIdx !== -1 ? comboRaw.slice(0, colonIdx).trim() : comboRaw;
  const comboItemsRaw = colonIdx !== -1 ? comboRaw.slice(colonIdx + 1).trim() : "";
  const selected = comboItemsRaw
    ? comboItemsRaw
        .split(comboItemsRaw.includes("+") ? "+" : ",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const isB3G1 = /buy 3 get 1 free/i.test(comboHeader);
  const itemsListHtml = selected
    .map((n, idx) => `${idx + 1}. ${n}${isB3G1 && idx === 3 ? " (FREE)" : ""}`)
    .join("<br/>");

  return `
    <tr>
      <td style="padding: 10px 8px; border-bottom: 1px solid #f3e8d2; font-size: 13px; color: #2C1810;">
        <strong>${comboHeader}</strong> <span style="font-size: 11px; color: #7A2E1B;">(Combo &times; ${qty})</span><br/>
        <span style="font-size: 11px; color: #555; display: inline-block; margin-top: 4px;">${itemsListHtml}</span>
      </td>
      <td style="padding: 10px 8px; border-bottom: 1px solid #f3e8d2; text-align: right; font-size: 13px; font-weight: bold; color: #5C2314;">
        &#8377;${lineTotal}
      </td>
    </tr>
  `;
};

const getStatusEmailCopy = (status, userName, orderCode) => {
  const s = String(status || "Order Placed").trim().toLowerCase();
  if (s === "order placed") {
    return {
      subject: `Thank you! Order ${orderCode} Confirmed — Baba Food Products`,
      heading: `Thank You for Your Order, ${userName}!`,
      badgeColor: "#7A2E1B",
      message:
        "We are delighted to receive your order! Our kitchen is preparing your homemade South Indian delicacies fresh in small batches with pure ingredients and utmost care.",
    };
  }
  if (s === "packing") {
    return {
      subject: `Order ${orderCode} is Being Packed Fresh — Baba Food Products`,
      heading: `Packing Your Fresh Goodies, ${userName}!`,
      badgeColor: "#9A3412",
      message:
        "Good news! Your order is currently being freshly packed and sealed in airtight food-grade pouches to preserve authentic homemade aroma and crunch.",
    };
  }
  if (s === "shipped") {
    return {
      subject: `Order ${orderCode} Shipped! On Its Way — Baba Food Products`,
      heading: `Your Order Has Been Shipped, ${userName}!`,
      badgeColor: "#1D4ED8",
      message:
        "Great news! Your Baba Food Products parcel has been dispatched and is on its way to your doorstep. Get ready to enjoy fresh homemade taste!",
    };
  }
  if (s === "out for delivery") {
    return {
      subject: `Order ${orderCode} is Out for Delivery Today — Baba Food Products`,
      heading: `Arriving Soon, ${userName}!`,
      badgeColor: "#0369A1",
      message:
        "Your order is out for delivery today! Keep your phone handy — your fresh homemade treats will reach you very soon.",
    };
  }
  if (s === "delivered") {
    return {
      subject: `Order ${orderCode} Delivered! Thank You — Baba Food Products`,
      heading: `Delivered with Love, ${userName}!`,
      badgeColor: "#047857",
      message:
        "Your order has been delivered! Thank you so much for ordering from Baba Food Products. We hope every spoonful brings authentic homemade warmth to your table — we would love to serve you again soon!",
    };
  }
  return {
    subject: `Order ${orderCode} Status Update: ${status} — Baba Food Products`,
    heading: `Order Status Updated: ${status}`,
    badgeColor: "#5C2314",
    message: `Your order ${orderCode} status has been updated to "${status}". Thank you for choosing Baba Food Products.`,
  };
};

export const sendOrderStatusEmail = async ({
  order,
  userEmail,
  userName = "Valued Customer",
  status,
  frontendUrl,
}) => {
  if (!userEmail) return { sent: false, error: "No recipient email." };
  if (!isMailConfigured()) {
    console.log(`[ORDER EMAIL SKIPPED - NO SMTP] ${status} -> ${userEmail} (${order?.orderCode || order?._id})`);
    return { sent: false, error: "SMTP not configured." };
  }

  const senderEmail = (process.env.SMTP_USER || "").trim();
  const orderCode =
    order?.orderCode || `HB-${String(order?._id || "").slice(-6).toUpperCase()}`;
  const siteUrl = (process.env.FRONTEND_URL || frontendUrl || "https://mvx4xlkm-5173.inc1.devtunnels.ms").replace(/\/+$/, "");
  const ordersUrl = `${siteUrl}/orders?account=${encodeURIComponent(userEmail)}`;
  const copy = getStatusEmailCopy(status || order?.status, userName, orderCode);
  const itemsRows = (order?.items || []).map(formatOrderItemRowHtml).join("");
  const addr = order?.address || {};
  const addressLine = [addr.street, addr.city, addr.state, addr.country, addr.zipcode]
    .filter(Boolean)
    .join(", ");

  try {
    const info = await deliverMail({
      replyTo: senderEmail || undefined,
      to: userEmail,
      subject: copy.subject,
      text: `${copy.heading}\n\nStatus: ${status || order?.status || "Order Placed"}\nOrder ID: ${orderCode}\nTotal: Rs. ${order?.amount || 0}\n\n${copy.message}\n\nTrack your order: ${ordersUrl}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 580px; margin: auto; border: 1px solid #eadcc5; border-radius: 14px; overflow: hidden; background: #fffdf9;">
          <div style="background: #5C2314; padding: 20px 24px; color: #FAF6F0;">
            <p style="margin: 0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #FCD34D;">Baba Food Products &bull; Tradition &bull; Taste &bull; Devotion</p>
            <h2 style="margin: 6px 0 0; font-size: 20px;">${copy.heading}</h2>
          </div>

          <div style="padding: 22px 24px;">
            <div style="display: inline-block; padding: 5px 12px; border-radius: 999px; background: #FFF8EC; border: 1px solid #F59E0B; color: ${copy.badgeColor}; font-size: 12px; font-weight: bold;">
              Status: ${status || order?.status || "Order Placed"}
            </div>
            <p style="color: #374151; font-size: 14px; line-height: 1.6; margin: 14px 0 18px;">
              ${copy.message}
            </p>

            <div style="background: #FAF6F0; border: 1px solid #eadcc5; border-radius: 10px; padding: 14px; margin-bottom: 18px;">
              <p style="margin: 0 0 6px; font-size: 12px; color: #6b7280;">
                <strong>Order ID:</strong> ${orderCode} &nbsp;|&nbsp;
                <strong>Payment:</strong> ${order?.paymentMethod || "COD"} (${order?.payment ? "Paid" : "Pending"})
              </p>
              ${addressLine ? `<p style="margin: 0; font-size: 12px; color: #6b7280;"><strong>Delivery Address:</strong> ${addressLine}</p>` : ""}
            </div>

            <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
              <thead>
                <tr style="background: #FAF6F0;">
                  <th style="padding: 8px; text-align: left; font-size: 12px; color: #5C2314; border-bottom: 1px solid #eadcc5;">Ordered Items</th>
                  <th style="padding: 8px; text-align: right; font-size: 12px; color: #5C2314; border-bottom: 1px solid #eadcc5;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${itemsRows}
              </tbody>
              <tfoot>
                ${order?.discount > 0 ? `
                <tr>
                  <td style="padding: 8px; font-size: 12px; color: #047857;">Discount (${order?.couponCode || "Coupon"})</td>
                  <td style="padding: 8px; text-align: right; font-size: 12px; color: #047857;">-&#8377;${order.discount}</td>
                </tr>` : ""}
                <tr>
                  <td style="padding: 10px 8px; font-size: 14px; font-weight: bold; color: #2C1810;">Total Paid / Payable</td>
                  <td style="padding: 10px 8px; text-align: right; font-size: 16px; font-weight: bold; color: #5C2314;">&#8377;${order?.amount || 0}</td>
                </tr>
              </tfoot>
            </table>

            <div style="text-align: center; margin: 22px 0 10px;">
              <a href="${ordersUrl}" style="display: inline-block; background: #7A2E1B; color: #ffffff; text-decoration: none; padding: 12px 26px; border-radius: 10px; font-size: 14px; font-weight: bold;">
                Track Order
              </a>
            </div>
          </div>

          <div style="background: #FAF6F0; padding: 12px 24px; text-align: center; font-size: 11px; color: #78716c; border-top: 1px solid #eadcc5;">
            Pure Veg &bull; Homemade in Chennai &bull; FSSAI Reg. No: 22426540003447
          </div>
        </div>
      `,
    });
    console.log(`[ORDER EMAIL SENT] ${status || order?.status} -> ${userEmail} (${orderCode}) | id=${info.messageId}`);
    return { sent: true };
  } catch (err) {
    console.error("Order status email error:", err.message);
    return { sent: false, error: err.message };
  }
};

export const sendEnquiryEmail = async ({ fromName, fromEmail, fromPhone, message, toEmail = "abhisheksikaravi@gmail.com" }) => {
  if (!isMailConfigured()) {
    console.log(`[USER ENQUIRY] From: ${fromName} <${fromEmail}> (${fromPhone}) | To: ${toEmail} | Message: ${message}`);
    return { sent: false, error: "Mail server not configured yet." };
  }

  const senderEmail = (process.env.SMTP_USER || "").trim();
  try {
    await deliverMail({
      from: senderEmail ? `"${fromName} (via Baba Food Products)" <${senderEmail}>` : undefined,
      to: toEmail,
      replyTo: fromEmail,
      subject: `Customer Doubt / Enquiry from ${fromName}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; border: 1px solid #f3e8d2; border-radius: 12px; padding: 22px; background: #fffdf8;">
          <h3 style="color: #5C2314; margin: 0 0 12px;">New Customer Question</h3>
          <p style="margin: 4px 0; font-size: 13px; color: #444;"><strong>From:</strong> ${fromName}</p>
          <p style="margin: 4px 0; font-size: 13px; color: #444;"><strong>Email:</strong> ${fromEmail}</p>
          ${fromPhone ? `<p style="margin: 4px 0; font-size: 13px; color: #444;"><strong>Phone:</strong> ${fromPhone}</p>` : ""}
          <div style="margin-top: 14px; padding: 14px; background: #FFF8EC; border-left: 4px solid #7A2E1B; border-radius: 6px; color: #2C1810; font-size: 14px; white-space: pre-wrap;">${message}</div>
          <p style="margin-top: 14px; font-size: 11px; color: #777;">Hit Reply to respond directly to ${fromEmail}.</p>
        </div>
      `
    });
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err.message };
  }
};

export const sendBackInStockEmail = async ({
  product,
  userEmail,
  userName = "Valued Customer",
  frontendUrl,
}) => {
  if (!userEmail || !product) return { sent: false, error: "Missing recipient or product." };
  if (!isMailConfigured()) {
    console.log(`[BACK IN STOCK EMAIL SKIPPED - NO SMTP] ${product.name} -> ${userEmail}`);
    return { sent: false, error: "SMTP not configured." };
  }

  const senderEmail = (process.env.SMTP_USER || "").trim();
  const siteUrl = (
    process.env.FRONTEND_URL ||
    frontendUrl ||
    "https://mvx4xlkm-5173.inc1.devtunnels.ms"
  ).replace(/\/+$/, "");
  const productUrl = `${siteUrl}/product/${product._id}`;
  const imgUrl = Array.isArray(product.image) && product.image[0] ? product.image[0] : "";
  const sizesLabel = Array.isArray(product.sizes) && product.sizes.length > 0
    ? product.sizes.join(", ")
    : "Standard Pack";

  try {
    const info = await deliverMail({
      replyTo: senderEmail || undefined,
      to: userEmail,
      subject: `Back in Stock! ${product.name} is Available Now — Baba Food Products`,
      text: `Hi ${userName},\n\nGood news! ${product.name} (${product.category}) is available now starting at Rs. ${product.price}.\n\nView & order it here: ${productUrl}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; border: 1px solid #eadcc5; border-radius: 14px; overflow: hidden; background: #fffdf9;">
          <div style="background: #5C2314; padding: 20px 24px; color: #FAF6F0;">
            <p style="margin: 0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #FCD34D;">Baba Food Products &bull; Back in Stock Alert</p>
            <h2 style="margin: 6px 0 0; font-size: 20px;">Good News, ${userName}!</h2>
          </div>

          <div style="padding: 22px 24px;">
            <p style="color: #374151; font-size: 14px; line-height: 1.6; margin: 0 0 16px;">
              The product you were looking for is <strong>freshly prepared and available now</strong>! Grab your pack before it sells out again.
            </p>

            <div style="display: flex; gap: 14px; align-items: center; background: #FAF6F0; border: 1px solid #eadcc5; border-radius: 12px; padding: 14px; margin-bottom: 18px;">
              ${imgUrl ? `<img src="${imgUrl}" alt="${product.name}" style="width: 84px; height: 84px; object-fit: cover; border-radius: 10px; border: 1px solid #eadcc5;" />` : ""}
              <div>
                <p style="margin: 0; font-size: 15px; font-weight: bold; color: #2C1810;">${product.name}</p>
                <p style="margin: 4px 0; font-size: 12px; color: #6b7280;">${product.category} &bull; Packs: ${sizesLabel}</p>
                <p style="margin: 4px 0 0; font-size: 15px; font-weight: bold; color: #5C2314;">Starting at &#8377;${product.price}</p>
              </div>
            </div>

            <div style="text-align: center; margin: 20px 0 8px;">
              <a href="${productUrl}" style="display: inline-block; background: #7A2E1B; color: #ffffff; text-decoration: none; padding: 12px 26px; border-radius: 10px; font-size: 14px; font-weight: bold;">
                Show Product
              </a>
            </div>
          </div>

          <div style="background: #FAF6F0; padding: 12px 24px; text-align: center; font-size: 11px; color: #78716c; border-top: 1px solid #eadcc5;">
            Pure Veg &bull; Homemade in Chennai &bull; FSSAI Reg. No: 22426540003447
          </div>
        </div>
      `,
    });
    console.log(`[BACK IN STOCK EMAIL SENT] ${product.name} -> ${userEmail} | id=${info.messageId}`);
    return { sent: true };
  } catch (err) {
    console.error("Back in stock email error:", err.message);
    return { sent: false, error: err.message };
  }
};
