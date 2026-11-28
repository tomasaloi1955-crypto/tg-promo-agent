// Эталонный бот интенсива «Нейропоток»: приём заявок, Cloudflare Workers, без базы данных.
// Переменные (Cloudflare → Settings → Variables and Secrets):
//   BOT_TOKEN — токен от @BotFather (тип Secret), ADMIN_ID — твой id от @userinfobot.
// Путь клиентки: /start → «Отправить номер» → выбор услуги → заявка приходит тебе.
// Подключение: открой адрес бота (…workers.dev) в браузере — он сам подключится к Telegram.

const SERVICES = ["Маникюр", "Педикюр", "Покрытие"];   // ← свои услуги
const TEXTS = {
  hello: "Ассаляму алейкум! 🌸 Я помогу записаться.\nНажми кнопку ниже, чтобы оставить номер телефона.",
  share: "📱 Отправить номер",
  got: "Спасибо, номер получен ✅",
  choose: "Какая услуга нужна?",
  done: "Готово! Заявка принята ✅ Мастер скоро напишет тебе.",
  other: "Нажми /start, чтобы оставить заявку 🌸",
};

export default {
  async fetch(request, env) {
    // Открыла адрес бота в браузере → бот сам подключается к Telegram (вебхук)
    if (request.method !== "POST") {
      const url = new URL(request.url).origin;
      const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/setWebhook?url=${encodeURIComponent(url)}`);
      const ok = (await r.json()).ok;
      return new Response(ok ? "Бот подключён ✅ Открой его в Telegram и нажми Старт"
                             : "Не получилось 😔 Проверь BOT_TOKEN в Settings → Variables",
        { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    const update = await request.json();
    const tg = (method, body) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });

    const msg = update.message;
    if (msg && msg.contact) {
      // номер пришёл → показываем услуги; номер прячем в кнопки, базы не нужно
      const phone = msg.contact.phone_number.replace(/[^\d+]/g, "").slice(0, 20);
      await tg("sendMessage", { chat_id: msg.chat.id, text: TEXTS.got, reply_markup: { remove_keyboard: true } });
      await tg("sendMessage", { chat_id: msg.chat.id, text: TEXTS.choose,
        reply_markup: { inline_keyboard: SERVICES.map((s, i) => [{ text: s, callback_data: `s:${i}:${phone}` }]) } });
    } else if (msg && msg.text === "/start") {
      await tg("sendMessage", { chat_id: msg.chat.id, text: TEXTS.hello,
        reply_markup: { keyboard: [[{ text: TEXTS.share, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } });
    } else if (msg) {
      await tg("sendMessage", { chat_id: msg.chat.id, text: TEXTS.other });
    }

    const cb = update.callback_query;
    if (cb && cb.data.startsWith("s:")) {
      const [, i, phone] = cb.data.split(":");
      const who = cb.from.first_name + (cb.from.username ? ` (@${cb.from.username})` : "");
      await tg("sendMessage", { chat_id: env.ADMIN_ID,
        text: `🆕 Новая заявка\nИмя: ${who}\nТелефон: ${phone}\nУслуга: ${SERVICES[+i] || "—"}` });
      await tg("answerCallbackQuery", { callback_query_id: cb.id });
      await tg("editMessageText", { chat_id: cb.message.chat.id, message_id: cb.message.message_id,
        text: `${TEXTS.done}\nУслуга: ${SERVICES[+i] || "—"}` });
    }
    return new Response("ok");
  },
};
