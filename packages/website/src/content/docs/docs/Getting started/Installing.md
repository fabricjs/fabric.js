---
date: '2015-03-10'
title: 'Getting started'
description: 'Getting started with Fabric.js'
sidebar:
  order: 100
---

## Installation

Choose the package for your runtime. These examples use Fabric.js 7.5 beta 2.

### Browser

```shell
npm install @fabricjs/browser@7.5.0-beta.2
```

```js
import { Canvas, Rect } from '@fabricjs/browser';
```

To use a browser module directly from a CDN, include this in your HTML.

```html
<script type="module">
  import { Canvas, Rect } from 'https://cdn.jsdelivr.net/npm/@fabricjs/browser@7.5.0-beta.2/+esm';
</script>
```

### Node.js

```shell
npm install @fabricjs/node@7.5.0-beta.2
```

```js
import { StaticCanvas, Rect } from '@fabricjs/node';
```

Install optional extensions such as `@fabricjs/cropping-controls` separately.
Keep all `@fabricjs/*` packages on the same version so they share a single
`@fabricjs/core` instance.

## Browser support

Following is a table portraying which browsers are supported.
In general you can always re-transpile to support older browsers, but some canvas features can't be transpiled or polyfilled.

|   Context   | Supported Version | Notes                           |
| :---------: | :---------------: | ------------------------------- |
|   Firefox   |        ✔️         | >= 58                           |
|   Safari    |        ✔️         | >= 11                           |
|    Opera    |        ✔️         | chromium based                  |
|   Chrome    |        ✔️         | >= 64                           |
|    Edge     |        ✔️         | chromium based                  |
| Edge Legacy |        ❌         |
|    IE11     |        ❌         |
|   Node.js   |        ✔️         | >= 20 |