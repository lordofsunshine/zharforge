# Zharforge

<p align="center">
  <img src="https://i.postimg.cc/jjCCRdSN/banner.webp" width="100%" alt="Zharforge banner" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-22.16%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22.16 or newer" />
  <img src="https://img.shields.io/badge/Discord-OAuth2-5865F2?logo=discord&logoColor=white" alt="Discord OAuth2" />
  <img src="https://img.shields.io/badge/Workflows-JSON-181717?logo=json&logoColor=white" alt="JSON workflow import and export" />
  <img src="https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white" alt="SQLite" />
</p>

<p align="center">
  <strong>Visual Discord bot builder with built-in hosting.</strong><br />
  Create, configure, and manage your bot workflows in the browser. No Docker required.
</p>

<p align="center">
  <a href="#english">🇬🇧 English</a> · <a href="#russian">🇷🇺 Русский</a>
</p>

---

## 📸 Screenshots / Скриншоты

<p align="center">A look at the Zharforge interface / Так выглядит интерфейс Zharforge</p>

<table>
  <tr>
    <td width="33.33%" align="center"><a href="https://i.postimg.cc/tsxt3fH7/screenshot-analytics-logs.png"><img src="https://i.postimg.cc/tsxt3fH7/screenshot-analytics-logs.png" width="100%" alt="Zharforge screenshot 1" /></a></td>
    <td width="33.33%" align="center"><a href="https://i.postimg.cc/MnQb7486/screenshot-builder-actions.png"><img src="https://i.postimg.cc/MnQb7486/screenshot-builder-actions.png" width="100%" alt="Zharforge screenshot 2" /></a></td>
    <td width="33.33%" align="center"><a href="https://i.postimg.cc/rDrC1bLs/screenshot-builder-trigger.png"><img src="https://i.postimg.cc/rDrC1bLs/screenshot-builder-trigger.png" width="100%" alt="Zharforge screenshot 3" /></a></td>
  </tr>
  <tr>
    <td width="33.33%" align="center"><a href="https://i.postimg.cc/G4yJFN1H/screenshot-dashboard.png"><img src="https://i.postimg.cc/G4yJFN1H/screenshot-dashboard.png" width="100%" alt="Zharforge screenshot 4" /></a></td>
    <td width="33.33%" align="center"><a href="https://i.postimg.cc/v4VLrjdm/screenshot-landing.png"><img src="https://i.postimg.cc/v4VLrjdm/screenshot-landing.png" width="100%" alt="Zharforge screenshot 5" /></a></td>
    <td width="33.33%"></td>
  </tr>
</table>

<p align="center">Open any screenshot to view it at its original size / Нажмите на скриншот, чтобы открыть его в исходном размере</p>

---

<a id="english"></a>

# 🇬🇧 English

Zharforge is a Discord bot builder that hosts bots for you and documents the workflow JSON format it imports and exports. After you sign in with Discord and connect a bot token, you can configure triggers and actions in the browser, import or export flows, and start or stop the bot whenever you need it.

The project is still young and under active development, so a star helps support its growth. ⭐

🌐 **Explore the project in more detail:** [wiki.lordofsunshine.wiki](https://wiki.lordofsunshine.wiki/)

## 🆕 What's New

Recent updates expanded the trigger and action set and made the builder more comfortable to use:

- Flows can now start from select menus, modals, role changes, new threads and voice state changes, on top of slash commands, keywords, reactions, buttons, welcomes and leaves.
- Messages can carry polls, giveaways, suggestions, select menus, modal forms and Discord markdown with a live preview.
- Member actions and buttons can target another user through an ID, mention or variable, and every role or moderation action now requires a staff role gate.
- Slash commands that contain moderation or role actions receive matching Discord default member permissions, while the runtime role gate still applies to every run.
- Flows support variables, XP, levels, balance, temporary roles, temporary channels and persistent scheduled tasks stored in SQLite.
- The builder gained compact flow groups, a pinned sidebar, a hideable preview, an overflow top menu, analytics charts and a downloadable PDF copy of the documentation.
- Pending buttons show a rotating border while an action runs, and leaving a bot with unsaved changes asks for confirmation.
- Host controls now include a per-user process limit, clearer runtime errors and automatic cleanup of giveaway, suggestion and starboard records older than 30 days.

## ✨ Features

- **Triggers:** slash commands, keywords, welcome and leave events, reactions, buttons, select menus, modals, role changes, new threads, and voice state changes.
- **Actions:** send messages, polls, giveaways, suggestions, select menus, modals, reactions, roles and temporary roles, temporary channels, timeouts, kick, ban, variables, XP, levels, balance, starboard, and internal JSON storage.
- **Rich messages:** Discord markdown with live preview, variables, embeds, attachments, buttons, select menus, and modal forms.
- **Button actions:** reply, add or remove a role, or kick or ban a member. Moderation and role actions can target a specific user by ID, mention or variable, and require a role from the user who runs them.
- **Persistent state:** per-user and per-server variables, XP and levels, balance, internal JSON data, and scheduled cleanup tasks stored in SQLite.
- **Starboard:** configurable channel, reaction emoji, and threshold for reposting popular messages from public channels.
- **Workflow controls:** per-flow cooldowns, ordered actions, stop-on-error behavior, and optional parallel message actions.
- **JSON import and export:** import and export workflows using the documented JSON format.
- **Developer documentation:** the full reference for triggers, actions, variables, rich messages, starboard, analytics, limits, and the import format is available at `/docs`, with a downloadable PDF.
- **Bot settings:** presence settings, test-server command synchronization, starboard setup, invite links, and token rotation.
- **Runtime logs:** live logs with incremental polling and an API for checking the current process status.
- **Analytics:** tabbed overview with uptime, command activity, recent servers, member counts, and latency.
- **Workflow tools:** duplicate workflows, send test messages, and select Discord channels and roles.
- **Host limits:** per-user bot limits, a per-user running process cap, optional Discord account allowlisting, and configurable process, memory, CPU, and disk limits.

## 🚀 Getting started

<details>
<summary>📋 Requirements</summary>

- Node.js version 22.16 or newer
- npm
- A Discord application with the OAuth2 redirect URI configured as `http://localhost:3000/callback` for local development
- The application's bot token

</details>

<details>
<summary>🛠️ Installation and launch</summary>

1. Copy `.env.example` to `.env` and set `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, and `DISCORD_REDIRECT_URI`. The file is grouped by category: server and HTTP, Discord OAuth2, accounts and limits, bot processes, flow execution, upload storage, and access and startup.
2. Install dependencies and build the client:

   ```bash
   npm ci
   npm run build
   ```

3. Start the server:

   ```bash
   npm start
   ```

   The launcher rebuilds the client only when its source files are newer than the existing build. It does not check for or install dependency updates, so review lockfile changes and run the test suite before updating packages.

4. Open `http://localhost:3000` and sign in with Discord.

</details>

<details>
<summary>⚙️ Configuration</summary>

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port. |
| `HOST` | `0.0.0.0` | Interface to bind. Use `127.0.0.1` when a reverse proxy runs on the same machine. |
| `PUBLIC_ORIGIN` | `http://localhost:3000` | Public origin used for canonical links and request-origin validation. |
| `TRUST_PROXY` | `false` | Comma-separated list of trusted proxy IP addresses or CIDRs. Do not set this to `true`, because trusting every source allows clients to forge forwarded IP headers. |
| `COOKIE_SECURE` | `true` in production, otherwise `false` | Overrides the Secure flag on session cookies. Production deployments should use HTTPS. |
| `MASTER_KEY` | Generated file | Optional external key for bot-token encryption. Keep it private and stable across restarts. |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI` | Not set | Discord OAuth2 credentials and callback URL. OAuth uses PKCE. |
| `MAX_BOTS_PER_USER` | `3` | Maximum number of bots per Discord user. |
| `MAX_FLOWS_PER_BOT` | `100` | Maximum number of flows per bot. |
| `MAX_BOT_PROCESSES` | `20` | Maximum number of bot processes running at the same time on this host. |
| `MAX_BOT_PROCESSES_PER_USER` | `5` | Maximum number of bot processes one Discord user can run at the same time. |
| `BOT_MEMORY_MB` | `256` | V8 heap limit in MiB for each bot process. The host also stops a process if its RSS exceeds 150% of this value. |
| `MAX_BOT_CPU_PERCENT` | `90` | CPU usage threshold per bot process. A bot is stopped after three consecutive five-second samples above this threshold. |
| `MAX_CONCURRENT_FLOWS` | `10` | Maximum number of flows executing concurrently in one bot process. |
| `MAX_QUEUED_FLOWS` | `100` | Maximum number of flows waiting for an execution slot in one bot process. |
| `FLOW_QUEUE_TIMEOUT_MS` | `30000` | Maximum time a flow can wait in the execution queue, in milliseconds. |
| `FLOW_TIMEOUT_MS` | `30000` | Time after which a flow is reported as timed out. The execution slot remains occupied until the operation actually settles. |
| `MAX_UPLOADS_PER_BOT` | `100` | Maximum number of uploaded files stored for one bot. |
| `MAX_UPLOAD_BYTES_PER_BOT` | `104857600` | Total upload storage per bot, in bytes. |
| `MAX_TOTAL_UPLOAD_BYTES` | `10737418240` | Total upload storage across the host, in bytes. |
| `ALLOWED_DISCORD_USER_IDS` | Empty | Optional comma-separated list of Discord user IDs allowed to sign in. An empty value means registration is open. |
| `RESUME_STAGGER_MS` | `1500` | Delay between resuming bots after a server restart. |
| `RESTRICTED_MODE` | `false` | Automatically stops each bot process after 15 minutes. Users can start it again for another test session, and the remaining time is preserved across host restarts. |

</details>

<details>
<summary>⏱️ Restricted mode and hosted demo</summary>

Set `RESTRICTED_MODE=true` in `.env` and restart Zharforge. Each bot process can run for up to 15 minutes per start. When the limit is reached, the process is stopped and its desired-running flag is cleared. Users can still edit and save workflows, send test messages, and manually start another test session, but every run is limited to 15 minutes. If the host restarts during a session, only the remaining time is restored.

I have linked the hosted platform from the GitHub project so you can try the service for yourself. I enabled `RESTRICTED_MODE` on my host to avoid putting unnecessary load on the hosting environment, so bots running on my instance will not stay online 24/7.

</details>

<details>
<summary>🔐 Security and server operation</summary>

- Session cookies are HTTP-only and use `SameSite=Lax`. The Secure flag is enabled by default in production.
- OAuth authorization uses state validation and PKCE.
- Unsafe API requests without a matching same-origin `Origin` are rejected.
- Bot tokens are verified through Discord REST, encrypted with AES-256-GCM, and never returned to the browser.
- Uploaded content is identified by file signatures. SVG files are not served inline; uploaded files use `nosniff` and a restrictive sandbox CSP.
- Child bot processes receive only a small environment-variable allowlist and have a configurable V8 heap limit. They do not load the host `.env` file.
- Bot creation, upload quotas, and configuration updates use atomic database operations or optimistic version checks.
- API responses are not cached. Versioned build assets use long-lived immutable caching. Text and API responses are compressed with Brotli or gzip when the client supports it.

</details>

<details>
<summary>🗄️ Data and storage</summary>

- SQLite database: `data/app.db` (WAL mode)
- Token encryption key: `data/.master.key` (generated on first run unless `MASTER_KEY` is provided)
- Uploaded attachments: `data/uploads/<botId>/`

Keep the database and encryption key backed up together. Losing the encryption key makes stored bot tokens unusable.

Giveaway, suggestion and starboard records are pruned after 30 days, and records attached to deleted messages are cleaned up immediately.

</details>

<details>
<summary>🧪 Tests</summary>

Run `npm test` to execute the automated unit tests. Run `npm audit` regularly and review dependency updates before applying them.

</details>

<details>
<summary>📚 Developer documentation</summary>

Open `http://localhost:3000/docs` for the full flow JSON reference. It explains how to write flow files outside the platform, import them into a bot, save the configuration, and start the bot. The same page is available from the **Docs** button in the builder's top bar, and the complete documentation can be downloaded as a PDF.

</details>

<details>
<summary>🤖 Bot permissions</summary>

The invite link requests these Discord permissions: View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Add Reactions, Manage Roles, Manage Channels, Kick Members, Ban Members, and Moderate Members. To use newer actions, re-invite the bot with the link from Bot settings or grant those permissions to its role manually. The bot's highest role must be above the roles and members it needs to manage.

</details>

<details>
<summary>🧩 Discord intents</summary>

Keyword triggers and starboard require **Message Content Intent**, while welcome, leave, and role triggers require **Server Members Intent**. Reaction triggers, voice triggers, and other interactions use default intents. Enable the required privileged intents in the Discord Developer Portal under **Bot**, then restart Zharforge. Starboard only reposts public source channels where `@everyone` can view the channel.

</details>

---

<a id="russian"></a>

# 🇷🇺 Русский

Zharforge это конструктор Discord-ботов, который берёт хостинг на себя и документирует формат JSON для импорта и экспорта сценариев. После входа через Discord и подключения токена бота вы настраиваете триггеры и действия в браузере, переносите сценарии через JSON и запускаете или останавливаете бота, когда это нужно.

Проект ещё молодой и активно развивается, поэтому звезда помогает его поддержать. ⭐

🌐 **Подробнее о проекте:** [wiki.lordofsunshine.wiki](https://wiki.lordofsunshine.wiki/)

## 🆕 Что нового

Последние обновления расширили набор триггеров и действий и сделали работу в конструкторе удобнее:

- Сценарии теперь запускаются не только по slash-командам, ключевым словам, реакциям, кнопкам, приветствиям и уходу участников, но и по меню выбора, модальным окнам, изменению ролей, новым веткам и голосовому состоянию.
- Сообщения могут содержать опросы, розыгрыши, предложения, меню выбора, модальные формы и Discord-разметку с живым предпросмотром.
- Действия с участниками и кнопки умеют выбирать цель по ID, упоминанию или переменной, а для каждого действия с ролью или модерацией теперь обязательна проверка роли у того, кто его запускает.
- Slash-команды с модерационными действиями и действиями с ролями получают соответствующие права Discord по умолчанию, при этом проверка роли всё равно выполняется при каждом запуске.
- Сценарии поддерживают переменные, XP, уровни, баланс, временные роли, временные каналы и отложенные задачи, которые хранятся в SQLite.
- В конструкторе появились компактные группы сценариев, закреплённая боковая панель, скрываемый предпросмотр, верхнее меню с переполнением, графики аналитики и скачиваемая PDF-версия документации.
- Кнопки с ожидающим действием показывают вращающуюся рамку, а выход из бота с несохранёнными изменениями теперь требует подтверждения.
- В ограничениях хостинга появился лимит процессов на пользователя, ошибки запуска стали понятнее, а записи розыгрышей, предложений и starboard старше 30 дней удаляются автоматически.

## ✨ Возможности

- **Триггеры:** slash-команды, ключевые слова, приветствие и уход участников, реакции, кнопки, меню выбора, модальные окна, изменение ролей, новые ветки и изменение голосового состояния.
- **Действия:** отправка сообщений, опросы, розыгрыши, предложения, меню выбора, модальные окна, реакции, роли и временные роли, временные каналы, тайм-ауты, исключение и блокировка, переменные, XP, уровни, баланс, starboard и внутреннее JSON-хранилище.
- **Расширенные сообщения:** Discord-разметка с живым предпросмотром, переменные, embed-вставки, вложения, кнопки, меню выбора и модальные формы.
- **Действия кнопок:** ответ, выдача или снятие роли, исключение либо блокировка участника. Действия с ролями и модерацией могут выбрать другого пользователя по ID, упоминанию или переменной и требуют роль от того, кто их запускает.
- **Постоянное состояние:** пользовательские и серверные переменные, XP и уровни, баланс, внутренние JSON-данные и отложенные задачи очистки в SQLite.
- **Starboard:** настраиваемые канал, эмодзи реакции и порог для публикации популярных сообщений из публичных каналов.
- **Управление сценариями:** задержка повторного запуска для каждого сценария, заданный порядок действий, остановка при ошибке и возможность параллельной отправки сообщений.
- **Импорт и экспорт JSON:** перенос сценариев с помощью документированного формата JSON.
- **Документация для разработчиков:** полный справочник по триггерам, действиям, переменным, расширенным сообщениям, starboard, аналитике, лимитам и формату импорта доступен по адресу `/docs`, включая скачивание PDF.
- **Настройки ботов:** управление статусом, синхронизация команд с тестовым сервером, настройка starboard, ссылки-приглашения и смена токена.
- **Журнал событий:** просмотр новых записей и API для проверки текущего состояния процессов.
- **Статистика:** вкладки с обзором, временем работы, активностью команд, недавними серверами, числом участников и задержкой.
- **Инструменты для сценариев:** дублирование сценариев, отправка тестовых сообщений, выбор каналов и ролей Discord.
- **Ограничения хостинга:** лимиты количества ботов на пользователя, лимит одновременно запущенных процессов на пользователя, необязательный список разрешённых аккаунтов Discord и настраиваемые ограничения процессов, памяти, CPU и дискового пространства.

## 🚀 Начало работы

<details>
<summary>📋 Требования</summary>

- Node.js версии 22.16 или новее
- npm
- Приложение Discord с настроенным OAuth2 Redirect URI `http://localhost:3000/callback` для локальной разработки
- Токен бота этого приложения

</details>

<details>
<summary>🛠️ Установка и запуск</summary>

1. Скопируйте `.env.example` в `.env` и укажите значения `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` и `DISCORD_REDIRECT_URI`. Файл разделён на группы настроек: сервер и HTTP, Discord OAuth2, учётные записи и лимиты, процессы ботов, выполнение сценариев, хранилище загрузок, доступ и запуск.
2. Установите зависимости и соберите клиент:

   ```bash
   npm ci
   npm run build
   ```

3. Запустите сервер:

   ```bash
   npm start
   ```

   Скрипт запуска пересобирает клиент, только если его исходные файлы новее текущей сборки. Он не проверяет наличие обновлений зависимостей и не устанавливает их, поэтому перед обновлением пакетов проверьте изменения в lock-файле и запустите тесты.

4. Откройте `http://localhost:3000` и войдите через Discord.

</details>

<details>
<summary>⚙️ Настройки</summary>

| Переменная | Значение по умолчанию | Описание |
| --- | --- | --- |
| `PORT` | `3000` | Порт HTTP-сервера. |
| `HOST` | `0.0.0.0` | Сетевой интерфейс, на котором сервер принимает подключения. Используйте `127.0.0.1`, если обратный прокси работает на той же машине. |
| `PUBLIC_ORIGIN` | `http://localhost:3000` | Публичный адрес сервиса, который используется для канонических ссылок и проверки источника запросов. |
| `TRUST_PROXY` | `false` | Список доверенных IP-адресов прокси или CIDR-диапазонов через запятую. Не устанавливайте значение `true`, поскольку в этом случае любой клиент сможет подделать IP-адрес в заголовках пересылки. |
| `COOKIE_SECURE` | `true` в production, иначе `false` | Позволяет переопределить флаг Secure для сессионных cookie. В production следует использовать HTTPS. |
| `MASTER_KEY` | Создаётся в файле | Необязательный внешний ключ для шифрования токенов ботов. Храните его в безопасном месте и не меняйте между перезапусками. |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI` | Не заданы | Учётные данные Discord OAuth2 и URL обратного вызова. Для OAuth используется PKCE. |
| `MAX_BOTS_PER_USER` | `3` | Максимальное количество ботов на одного пользователя Discord. |
| `MAX_FLOWS_PER_BOT` | `100` | Максимальное количество сценариев для одного бота. |
| `MAX_BOT_PROCESSES` | `20` | Максимальное количество процессов ботов, которые могут одновременно работать на этом сервере. |
| `MAX_BOT_PROCESSES_PER_USER` | `5` | Максимальное количество процессов ботов, которые один пользователь Discord может запустить одновременно. |
| `BOT_MEMORY_MB` | `256` | Лимит кучи V8 в MiB для каждого процесса бота. Сервер также остановит процесс, если его RSS превысит 150% от этого значения. |
| `MAX_BOT_CPU_PERCENT` | `90` | Порог использования CPU для одного процесса бота. Бот будет остановлен, если три проверки подряд с интервалом в пять секунд покажут превышение этого порога. |
| `MAX_CONCURRENT_FLOWS` | `10` | Максимальное количество сценариев, которые могут одновременно выполняться в одном процессе бота. |
| `MAX_QUEUED_FLOWS` | `100` | Максимальное количество сценариев, ожидающих свободного слота на выполнение в одном процессе бота. |
| `FLOW_QUEUE_TIMEOUT_MS` | `30000` | Максимальное время ожидания сценария в очереди на выполнение, в миллисекундах. |
| `FLOW_TIMEOUT_MS` | `30000` | Время, после которого выполнение сценария считается превысившим лимит. Слот выполнения остаётся занятым, пока операция фактически не завершится. |
| `MAX_UPLOADS_PER_BOT` | `100` | Максимальное количество загруженных файлов, которые можно хранить для одного бота. |
| `MAX_UPLOAD_BYTES_PER_BOT` | `104857600` | Общий объём хранилища загруженных файлов для одного бота, в байтах. |
| `MAX_TOTAL_UPLOAD_BYTES` | `10737418240` | Общий объём хранилища загруженных файлов на всём сервере, в байтах. |
| `ALLOWED_DISCORD_USER_IDS` | Пустое значение | Необязательный список ID пользователей Discord, которым разрешён вход. ID указываются через запятую. Если список пуст, регистрация открыта для всех. |
| `RESUME_STAGGER_MS` | `1500` | Интервал между перезапусками ботов после перезапуска сервера. |
| `RESTRICTED_MODE` | `false` | Включает автоматическую остановку каждого процесса бота через 15 минут. Пользователь может снова запустить бота для следующего тестового сеанса, а оставшееся время сохраняется при перезапуске сервера. |

</details>

<details>
<summary>⏱️ Ограниченный режим</summary>

Установите `RESTRICTED_MODE=true` в файле `.env` и перезапустите Zharforge. Каждый процесс бота сможет работать не более 15 минут после запуска, по истечении этого времени процесс будет остановлен, а флаг, указывающий на необходимость работы бота, сброшен. Пользователи по-прежнему смогут редактировать и сохранять сценарии, отправлять тестовые сообщения и вручную запускать новые тестовые сеансы, однако каждый запуск будет ограничен 15 минутами. Если сервер перезапустится во время сеанса, после его восстановления будет доступно только оставшееся время.

На GitHub я оставил ссылку на эту платформу, чтобы вы смогли ощутить работу сервиса на практике; у себя я включил `restricted_mode`, дабы не нагружать хостинг, поэтому ваши боты не будут работать у меня 24 на 7!

</details>

<details>
<summary>🔐 Безопасность и работа сервера</summary>

- Сессионные cookie недоступны для чтения через JavaScript и используют параметр `SameSite=Lax`. В production флаг `Secure` включён по умолчанию.
- При OAuth-авторизации проверяется параметр `state` и используется PKCE.
- API отклоняет небезопасные запросы, если их заголовок `Origin` не соответствует источнику сервиса.
- Токены ботов проверяются через Discord REST API, шифруются с помощью AES-256-GCM и никогда не передаются обратно в браузер.
- Тип загруженного файла определяется по сигнатуре. SVG-файлы не отображаются напрямую; для загруженных файлов устанавливаются заголовок `nosniff` и ограничивающая CSP-политика с `sandbox`.
- Дочерние процессы ботов получают только ограниченный список переменных окружения, а для каждого процесса можно настроить лимит кучи V8. Файл `.env` хоста они не загружают.
- Создание ботов, контроль квот загрузки и изменение настроек выполняются с помощью атомарных операций базы данных или оптимистической проверки версии.
- Ответы API не кэшируются. Для статических файлов сборки с версией используется длительное неизменяемое кэширование. Текстовые ответы и ответы API сжимаются с помощью Brotli или gzip, если клиент их поддерживает.

</details>

<details>
<summary>🗄️ Данные</summary>

- База данных SQLite: `data/app.db` (режим WAL)
- Ключ шифрования токенов: `data/.master.key` (создаётся при первом запуске, если не задан `MASTER_KEY`)
- Загруженные вложения: `data/uploads/<botId>/`

Храните резервные копии базы данных и ключа шифрования вместе. Без ключа сохранённые токены ботов нельзя будет расшифровать и использовать.

Записи розыгрышей, предложений и starboard удаляются через 30 дней, а записи, привязанные к удалённым сообщениям, очищаются сразу.

</details>

<details>
<summary>🧪 Тесты</summary>

Запустите `npm test`, чтобы выполнить автоматические модульные тесты. Регулярно проверяйте зависимости командой `npm audit` и изучайте список обновлений перед их установкой.

</details>

<details>
<summary>📚 Документация для разработчиков</summary>

Полная документация по JSON-сценариям доступна по адресу `http://localhost:3000/docs`. В ней описано, как создавать файлы сценариев вне платформы, импортировать их в бота, сохранять настройки и запускать бота. Открыть эту страницу также можно кнопкой **Docs** в верхней панели конструктора, а всю документацию можно скачать в PDF.

</details>

<details>
<summary>🤖 Разрешения бота</summary>

Ссылка-приглашение запрашивает следующие разрешения Discord: View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Add Reactions, Manage Roles, Manage Channels, Kick Members, Ban Members и Moderate Members. Чтобы использовать новые действия, пригласите бота повторно по ссылке из настроек бота или вручную выдайте его роли эти разрешения. Роль бота должна находиться выше ролей и участников, которыми он должен управлять.

</details>

<details>
<summary>🧩 Intents Discord</summary>

Для триггеров по ключевым словам и starboard требуется **Message Content Intent**, а для приветствий, ухода участников и изменения ролей требуется **Server Members Intent**. Триггеры реакций, голосовые триггеры и остальные взаимодействия используют стандартные intents. Включите необходимые привилегированные intents в Discord Developer Portal, в разделе **Bot**, а затем перезапустите бота. Starboard публикует сообщения только из публичных каналов, где `@everyone` может просматривать канал.

</details>

---

<p align="center">
  Made with ❤️ for Discord communities · Сделано с ❤️ для Discord-сообществ
</p>
