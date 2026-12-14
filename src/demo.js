export function renderDemoPage() {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Демонстрация персонального Telegram AI-ассистента на Cloudflare Workers">
  <title>My AI Assistant — демо</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #070a13;
      --surface: rgba(18, 24, 43, 0.82);
      --surface-strong: #151c31;
      --line: rgba(255, 255, 255, 0.1);
      --text: #f7f8ff;
      --muted: #aab3cb;
      --accent: #8b5cf6;
      --accent-2: #3b82f6;
      --success: #39d98a;
    }

    * {
      box-sizing: border-box;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      min-width: 320px;
      background:
        radial-gradient(circle at 15% 10%, rgba(139, 92, 246, 0.24), transparent 34rem),
        radial-gradient(circle at 88% 18%, rgba(59, 130, 246, 0.2), transparent 30rem),
        var(--bg);
      color: var(--text);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.55;
    }

    a {
      color: inherit;
      text-decoration: none;
    }

    .wrap {
      width: min(1120px, calc(100% - 32px));
      margin: 0 auto;
    }

    nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 24px 0;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }

    .logo {
      display: grid;
      width: 40px;
      height: 40px;
      place-items: center;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 14px;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      box-shadow: 0 12px 32px rgba(104, 76, 255, 0.28);
    }

    .nav-link {
      color: var(--muted);
      font-size: 14px;
      font-weight: 700;
    }

    .hero {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(320px, 430px);
      gap: 72px;
      align-items: center;
      padding: 68px 0 96px;
    }

    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 20px;
      padding: 8px 12px;
      border: 1px solid rgba(57, 217, 138, 0.28);
      border-radius: 999px;
      background: rgba(57, 217, 138, 0.08);
      color: #85f1b6;
      font-size: 13px;
      font-weight: 800;
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--success);
      box-shadow: 0 0 16px var(--success);
    }

    h1 {
      max-width: 760px;
      margin: 0;
      font-size: clamp(42px, 7vw, 72px);
      line-height: 1.02;
      letter-spacing: -0.055em;
    }

    .gradient {
      background: linear-gradient(110deg, #c4b5fd 5%, #818cf8 45%, #60a5fa 90%);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    .lead {
      max-width: 680px;
      margin: 26px 0 32px;
      color: var(--muted);
      font-size: clamp(18px, 2.2vw, 21px);
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }

    .button {
      display: inline-flex;
      min-height: 48px;
      align-items: center;
      justify-content: center;
      padding: 0 20px;
      border: 1px solid var(--line);
      border-radius: 14px;
      background: var(--surface);
      font-weight: 800;
      transition: transform 160ms ease, border-color 160ms ease;
    }

    .button:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 255, 255, 0.28);
    }

    .button.primary {
      border-color: transparent;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
    }

    .stats {
      display: flex;
      flex-wrap: wrap;
      gap: 28px;
      margin-top: 40px;
    }

    .stat strong {
      display: block;
      font-size: 22px;
    }

    .stat span {
      color: var(--muted);
      font-size: 13px;
    }

    .phone {
      position: relative;
      overflow: hidden;
      padding: 12px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 38px;
      background: linear-gradient(145deg, #282d3e, #0d101b);
      box-shadow: 0 34px 100px rgba(0, 0, 0, 0.48);
    }

    .screen {
      min-height: 620px;
      overflow: hidden;
      border-radius: 28px;
      background:
        linear-gradient(rgba(7, 9, 15, 0.82), rgba(7, 9, 15, 0.92)),
        radial-gradient(circle at 20% 20%, #5b2677, transparent 40%),
        #090b12;
    }

    .chat-head {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 18px;
      border-bottom: 1px solid var(--line);
      background: rgba(14, 17, 29, 0.88);
    }

    .avatar {
      display: grid;
      width: 42px;
      height: 42px;
      flex: 0 0 auto;
      place-items: center;
      border-radius: 50%;
      background: linear-gradient(135deg, #ffcb74, #ff965d);
      color: #fff;
      font-weight: 900;
    }

    .chat-title {
      font-weight: 850;
    }

    .status {
      color: var(--muted);
      font-size: 12px;
    }

    .messages {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 22px 14px;
    }

    .bubble {
      max-width: 88%;
      padding: 12px 14px;
      border-radius: 18px;
      font-size: 14px;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.14);
    }

    .bubble.user {
      align-self: flex-end;
      border-bottom-right-radius: 5px;
      background: linear-gradient(135deg, #7757ef, #a23ee6);
    }

    .bubble.bot {
      align-self: flex-start;
      border-bottom-left-radius: 5px;
      background: #25283a;
    }

    .bubble strong {
      display: block;
      margin-bottom: 4px;
    }

    .time {
      float: right;
      margin: 4px 0 -4px 10px;
      color: rgba(255, 255, 255, 0.58);
      font-size: 10px;
    }

    .keyboard {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-top: -6px;
    }

    .key {
      padding: 11px 8px;
      border-radius: 10px;
      background: #303449;
      text-align: center;
      font-size: 12px;
      font-weight: 800;
    }

    .key.done {
      grid-column: 1 / -1;
    }

    section {
      padding: 84px 0;
    }

    .section-head {
      max-width: 700px;
      margin-bottom: 32px;
    }

    h2 {
      margin: 0 0 14px;
      font-size: clamp(32px, 5vw, 48px);
      line-height: 1.08;
      letter-spacing: -0.04em;
    }

    .section-head p {
      margin: 0;
      color: var(--muted);
      font-size: 18px;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
    }

    .card {
      min-height: 190px;
      padding: 24px;
      border: 1px solid var(--line);
      border-radius: 22px;
      background: var(--surface);
      backdrop-filter: blur(18px);
    }

    .icon {
      display: grid;
      width: 44px;
      height: 44px;
      margin-bottom: 30px;
      place-items: center;
      border-radius: 13px;
      background: rgba(139, 92, 246, 0.14);
      font-size: 21px;
    }

    .card h3 {
      margin: 0 0 7px;
      font-size: 18px;
    }

    .card p {
      margin: 0;
      color: var(--muted);
      font-size: 14px;
    }

    .flow {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
    }

    .flow-item {
      position: relative;
      padding: 22px;
      border: 1px solid var(--line);
      border-radius: 18px;
      background: var(--surface-strong);
    }

    .flow-item span {
      display: block;
      margin-bottom: 12px;
      color: #9ca3ff;
      font-size: 12px;
      font-weight: 900;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .privacy {
      display: flex;
      gap: 18px;
      align-items: flex-start;
      margin-top: 28px;
      padding: 22px;
      border: 1px solid rgba(57, 217, 138, 0.22);
      border-radius: 18px;
      background: rgba(57, 217, 138, 0.06);
    }

    .privacy p {
      margin: 2px 0 0;
      color: var(--muted);
    }

    footer {
      display: flex;
      justify-content: space-between;
      gap: 24px;
      padding: 34px 0 48px;
      border-top: 1px solid var(--line);
      color: var(--muted);
      font-size: 13px;
    }

    @media (max-width: 860px) {
      .hero {
        grid-template-columns: 1fr;
        gap: 48px;
        padding-top: 40px;
      }

      .phone {
        width: min(430px, 100%);
        margin: 0 auto;
      }

      .grid {
        grid-template-columns: 1fr 1fr;
      }

      .flow {
        grid-template-columns: 1fr 1fr;
      }
    }

    @media (max-width: 560px) {
      .wrap {
        width: min(100% - 20px, 1120px);
      }

      nav {
        padding: 16px 0;
      }

      .hero,
      section {
        padding: 48px 0;
      }

      h1 {
        font-size: 43px;
      }

      .grid,
      .flow {
        grid-template-columns: 1fr;
      }

      .screen {
        min-height: 590px;
      }

      footer {
        flex-direction: column;
      }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <nav>
      <a class="brand" href="/demo" aria-label="My AI Assistant">
        <span class="logo">M</span>
        <span>My AI Assistant</span>
      </a>
      <a class="nav-link" href="https://github.com/Nitro92/myaiassistant12-bot">GitHub ↗</a>
    </nav>

    <main>
      <div class="hero">
        <div>
          <div class="eyebrow"><span class="dot"></span> Безопасная публичная демонстрация</div>
          <h1>Ассистент, который <span class="gradient">помнит и напоминает</span></h1>
          <p class="lead">
            Telegram-бот на Cloudflare Workers: понимает текст и голос,
            хранит полезный контекст и помогает доводить задачи до выполнения.
          </p>
          <div class="actions">
            <a class="button primary" href="#example">Посмотреть сценарий</a>
            <a class="button" href="https://github.com/Nitro92/myaiassistant12-bot">Исходный код</a>
          </div>
          <div class="stats">
            <div class="stat"><strong>10</strong><span>автоматических тестов</span></div>
            <div class="stat"><strong>1 мин</strong><span>точность проверки</span></div>
            <div class="stat"><strong>3 режима</strong><span>разово, еженедельно, интервал</span></div>
          </div>
        </div>

        <div class="phone" id="example" aria-label="Пример диалога с ботом">
          <div class="screen">
            <div class="chat-head">
              <div class="avatar">M</div>
              <div>
                <div class="chat-title">My AI Assistant</div>
                <div class="status">бот</div>
              </div>
            </div>
            <div class="messages">
              <div class="bubble user">
                Напомни мне через 2 минуты проверить демо
                <span class="time">21:23</span>
              </div>
              <div class="bubble bot">
                <strong>Напоминание сохранено ✅</strong>
                14.12.2026 в 21:25 по Москве<br>
                проверить демо
                <span class="time">21:23</span>
              </div>
              <div class="bubble bot">
                <strong>🔔 Напоминание</strong>
                проверить демо
                <span class="time">21:25</span>
              </div>
              <div class="keyboard" aria-label="Кнопки напоминания">
                <div class="key done">✅ Выполнено</div>
                <div class="key">⏰ На 15 минут</div>
                <div class="key">⏰ На 1 час</div>
              </div>
              <div class="bubble user">
                Запомни, что я занимаюсь автоматизацией
                <span class="time">21:26</span>
              </div>
              <div class="bubble bot">
                Сохранил в постоянную память ✅
                <span class="time">21:26</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section>
        <div class="section-head">
          <h2>Рабочие функции, а не макет</h2>
          <p>Публичная страница показывает реальные сценарии проекта. Сам интерфейс Telegram и личные данные владельца здесь не подключены.</p>
        </div>
        <div class="grid">
          <article class="card">
            <div class="icon">🎙️</div>
            <h3>Текст и голос</h3>
            <p>Голосовые сообщения распознаются, после чего выполняются как обычные команды.</p>
          </article>
          <article class="card">
            <div class="icon">🧠</div>
            <h3>Два уровня памяти</h3>
            <p>Короткий контекст разговора и отдельные постоянные факты без дублей.</p>
          </article>
          <article class="card">
            <div class="icon">⏰</div>
            <h3>Умные напоминания</h3>
            <p>Разовые и повторяющиеся задачи, перенос кнопкой и история выполнений.</p>
          </article>
          <article class="card">
            <div class="icon">⚡</div>
            <h3>Cloudflare Workers</h3>
            <p>Webhook и Cron Triggers работают без отдельного постоянно включённого сервера.</p>
          </article>
          <article class="card">
            <div class="icon">🗂️</div>
            <h3>Оптимизированный KV</h3>
            <p>Индекс напоминаний исключает полное сканирование хранилища каждую минуту.</p>
          </article>
          <article class="card">
            <div class="icon">✅</div>
            <h3>Автоматические тесты</h3>
            <p>GitHub Actions проверяет память, индексы, повторы и ошибки доставки.</p>
          </article>
        </div>
      </section>

      <section>
        <div class="section-head">
          <h2>Как проходит запрос</h2>
          <p>Проект разделён на независимые модули, а секреты хранятся только в Cloudflare.</p>
        </div>
        <div class="flow">
          <div class="flow-item"><span>01</span>Telegram отправляет webhook</div>
          <div class="flow-item"><span>02</span>Worker проверяет доступ</div>
          <div class="flow-item"><span>03</span>OpenAI разбирает запрос</div>
          <div class="flow-item"><span>04</span>KV хранит память и задачи</div>
        </div>
        <div class="privacy">
          <div aria-hidden="true">🔒</div>
          <div>
            <strong>Демонстрация изолирована</strong>
            <p>Страница статическая: она не читает KV, не вызывает OpenAI и не содержит токенов или личных сообщений.</p>
          </div>
        </div>
      </section>
    </main>

    <footer>
      <span>Вячеслав Соломатин · AI и автоматизация</span>
      <span>JavaScript · Cloudflare Workers · Telegram · OpenAI</span>
    </footer>
  </div>
</body>
</html>`;
}

export function createDemoResponse() {
  return new Response(renderDemoPage(), {
    headers: {
      "content-type": "text/html; charset=UTF-8",
      "cache-control": "public, max-age=3600",
      "content-security-policy":
        "default-src 'none'; style-src 'unsafe-inline'; " +
        "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
}
