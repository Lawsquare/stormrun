# Stormrun · 末日海啸

A browser-based 3D endless survival runner built with Three.js. Outrun a doomsday tsunami across a flooding city: sprint over rooftops, jump, boost, and use your grappling arm to escape the water and the tentacles behind you.

## Features

- **3D survival gameplay** — endless, procedurally streamed city with rising floodwater, rain, flying debris, and pursuing hazards; keyboard + touch controls (double jump, boost, grapple).
- **Run stats & local bests** — distance, survival time, tentacle proximity, saved in `localStorage`.
- **Global leaderboards** — all-time and weekly rankings, plus region flags and nickname retention.
- **Bilingual UI** — English / 中文 switch.
- **Cross-promo & ads** — links to other works and ad placements.
- **Admin tools** — traffic/engagement metrics and ad management (`dist/dashboard.html`, `dist/advertise.html`).

## Tech Stack

- **Frontend:** static HTML + vanilla JS (3D via Three.js, Web Audio SFX in `sfx/`).
- **Backend:** Cloudflare Pages Functions (`functions/`) with D1 (`stormrun-ads`) for scores, activity metrics, and ad sales.
- **Deploy:** Cloudflare Pages (`dist/` output, see `wrangler.toml`).

## Project Layout

```
index.html               Game shell & UI
game.js                  Game logic / Three.js scene
sfx/                     Sound effects
dist/                    Deployable site (game, dashboard, advertise pages)
functions/               Cloudflare Pages API (scores, activity, ads, metrics)
Redshift.html            Single-file standalone build of the game
corridor-preview.html    2D top-down corridor prototype
docs/incidents/          Operations / incident reports
```

## Local Development

```bash
npm install
# serve any way you like, e.g.:
npx wrangler pages dev dist
```

The game itself needs no build step. API functions run under Cloudflare Pages with the D1 binding `ADS`; configure optional env vars (`GUMROAD_URLS`, `AFDIAN_URLS`, `GUMROAD_SELLER_ID`) for ad channels.

## Links

- Live: https://stormrun.lawsquare.cc

---

# Stormrun · 末日海啸

一款基于 Three.js 的浏览器 3D 无尽跑酷生存游戏。在被海啸淹没的城市上空逃生：在楼顶间奔跑、跳跃、加速，并用机械钩爪挣脱触手与洪水的追击。

## 特性

- **3D 生存玩法** — 程序化无限延伸的城市、不断上涨的洪水、暴雨、飞散杂物与追击威胁；支持键盘与触屏操作（二段跳、冲刺、钩爪）。
- **成绩统计** — 飞行里程、生存时间、触手距离，本地最佳成绩保存在 `localStorage`。
- **全球排行榜** — 总榜与周榜，支持地区旗帜和昵称保留。
- **中英双语界面** — 一键切换。
- **作品推广与广告位**。
- **管理后台** — 访问/互动数据与广告管理（`dist/dashboard.html`、`dist/advertise.html`）。

## 技术栈

- **前端：** 静态 HTML + 原生 JS（Three.js 渲染，`sfx/` 为 Web Audio 音效）。
- **后端：** Cloudflare Pages Functions（`functions/`）+ D1 数据库（`stormrun-ads`），提供分数、活跃度与广告接口。
- **部署：** Cloudflare Pages（输出目录 `dist/`，见 `wrangler.toml`）。

## 项目结构

```
index.html               游戏页面与界面
game.js                  游戏逻辑 / Three.js 场景
sfx/                     音效文件
dist/                    可部署站点（游戏、数据后台、广告页）
functions/               Cloudflare Pages API（排行、统计、广告）
Redshift.html            单文件独立版游戏
corridor-preview.html    2D 俯视角走廊原型
docs/incidents/          运维 / 事故记录
```

## 本地运行

```bash
npm install
npx wrangler pages dev dist
```

游戏本体无需构建。API 依赖 Cloudflare Pages 环境及 D1 绑定 `ADS`；广告渠道可选配置环境变量 `GUMROAD_URLS`、`AFDIAN_URLS`、`GUMROAD_SELLER_ID`。

## 链接

- 在线游玩：https://stormrun.lawsquare.cc
