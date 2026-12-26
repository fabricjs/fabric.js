---
date: '2012-12-21'
description: 'Understanding what Fabric.js is in order to better use it in your projects'
title: Introduction to Fabric.js. Part 4
---

## Introduction to Fabric.js. Part 4.

We've covered so many topics in the previous series; from basic object manipulations to animations, events, filters, groups, and subclasses. But there's still couple of very interesting and useful things to discuss!

### Free drawing

If there's anything `<canvas>` really shines at, it's that it has an excellent support for free drawing! Since canvas is simply a 2D bitmap — a paper to paint on — performing free drawing is very natural. And of course Fabric takes care of this for us.

A free drawing mode is enabled simply by setting `isDrawingMode` property of Fabric canvas to `true`. This immediately makes any further clicks and movements on canvas get interpreted as a pencil/brush.

You can paint as many times on canvas as you wish, while `isDrawingMode` is `true`. But as soon as you perform any movement, followed by a "mouseup" event, Fabric fires "path:created" event and actually transforms just-drawn shape into a real `fabric.Path` instance!

If, at any moment, you set `isDrawingMode` back to `false`, you'll end up with all of the created path objects still present on canvas. And since they're good old `fabric.Path` objects, you can modify them any way you want — move, rotate, scale, etc.

There are also 2 properties available to customize free drawing — `freeDrawingBrush.color` and `freeDrawingBrush.width`. Both are available on Fabric canvas instances through `freeDrawingBrush` instance. `freeDrawingBrush.color` can be any regular color value and represents the color of a brush. `freeDrawingBrush.width` is a number in pixels, and represents brush thickness.

![](/article_assets/4_1.png)

In the near future, we are planning to add more options for free drawing — various versions of a brush (e.g. spray-like or chalk-like). Also custom brush patterns, and an option to extend with your own, similar to Fabric image filters.

[**Erasing**](/erasing) is another cool available feature that plays nicely with free drawing.

### Customization

One of the amazing things about Fabric is how customizable it is. You can tweak dozens of various parameters on canvas or canvas objects, in order to make things behave exactly the way you want. Let's take a look at some of them.

#### Locking objects

Every object on canvas can be locked in few ways. "lockMovementX", "lockMovementY", "lockRotation", "lockScalingX", "lockScalingY" are properties that lock corresponding object actions. So setting `object.lockMovementX` to `true` prevents object from being moved horizontally. You can still move it in vertical plane though. Simiarly, `lockRotation` prevents rotation and `lockScalingX`/`lockScalingY` — scaling. All of these are cumulative. You can combine them together in any way.

#### Changing borders, corners

You can control objects' borders and corners visibility via "hasControls" and "hasBorders" properties. Just set them to `false` and objects instantly render "naked".
```js
object.hasBorders = false;
```
![](/article_assets/4_2.png)
```js
object.hasControls = false;
```
![](/article_assets/4_3.png)

You can also change their appearance by tweaking some of the customization properties "cornerDashArray", "borderDashArray", "borderColor", "transparentCorners" "cornerColor", "cornerStrokeColor", "cornerStyle", "selectionBackgroundColor", "padding" and "cornerSize" properties.
```js
object.set({
  borderColor: 'red',
  cornerColor: 'green',
  cornerSize: 6
});
```
![](/article_assets/4_4.png)
```js
object.set({
  transparentCorners: false,
  cornerColor: 'blue',
  cornerStrokeColor: 'red',
  borderColor: 'red',
  cornerSize: 12,
  padding: 10,
  cornerStyle: 'circle',
  borderDashArray: [3, 3]
});
```  
![](/article_assets/4_4b.png)

#### Disabling selection

You can disable selection of objects on canvas by setting "selection" property of canvas to `false`. This prevents selection on absolutely everything displayed on canvas. If you only need to make certain objects unselectable, you can change "selectable" property of objects. Just set it to `false` and an object loses its interactivity.

#### Customizing selection

Now, what if you don't want to disable selection, but instead want to change its appearance? No problem.

There are 4 properties on canvas that control its presentation — "selectionColor", "selectionBorderColor", "selectionLineWidth", and "selectionDashArray". These should be pretty self-explanatory, so let's take a look at an example:
```js
canvas.add(new fabric.Circle({ radius: 30, fill: '#f55', top: 100, left: 100 }));

canvas.selectionColor = 'rgba(0,255,0,0.3)';
canvas.selectionBorderColor = 'red';
canvas.selectionLineWidth = 5;
```
![](/article_assets/4_8.png)

The last property — "selectionDashArray" — is not as straightforward. What it allows us to do is make selection lines dashed. The way to define dash pattern is by specifying intervals via an array. So to create a pattern where there's one long dash followed by one short dash, we could use something like `[10, 5]` as "selectionDashArray". This will draw a line that's 10px long, then skip 5px, draw 10px line again, and so on. If we were to use `[2, 4, 6]` array, the pattern would be created by drawing 2px line, then skipping 4px, then drawing 6px line, then skipping 2px, then drawing 4px line, then skipping 6px, and so on. You get the point. As an example, this is how `[5, 10]` pattern looks:

![](/article_assets/4_9.png)

#### Dashed stroke

Similarly to "selectionDashArray" on canvas, all Fabric objects have "strokeDashArray" property responsible for dashed pattern of any stroke performed on an object.
```js
var rect = new fabric.Rect({
  fill: '#06538e',
  width: 125,
  height: 125,
  stroke: 'red',
  strokeDashArray: [5, 5]
});
canvas.add(rect);
```
![](/article_assets/4_13.png)

#### Clickable area

As you know, all Fabric objects have bounding box that's used to drag an object, or rotate and scale it, when controls/corners are present. You might have noticed that object can be dragged even when clicking on the space within object's bounding box where nothing is drawn.

Take a look at this image:

![](/article_assets/4_14.png)

By default, all Fabric objects on canvas can be dragged by the bounding box. However, if you want different behavior — clicking/dragging objects only by its actual contents, you can use "perPixelTargetFind" property on an object. Just set it to `true` to get the desired behavior.

#### Rotating point

Since version 1.0 Fabric uses alternative UI by default — objects can no longer be scaled and rotated at the same time. Instead, there's a separate rotate control on each object. The corresponding property for that control is "hasRotatingPoint". You can customize its offset relative to the object via "rotatingPointOffset" numeric property.

![](/article_assets/4_10.png)

#### Object transformation

There's a number of other transformation-related properties available in Fabric **since version 1.0**. One of them is "uniScaleTransform" on canvas instance. It's `false` by default, and can be used to enable non-uniform scaling of object; in other words, it allows to change object's proportions when dragging by the corners.

![](/article_assets/4_15.png)

Then there are "centeredScaling" and "centeredRotation" properties (before v1.3.4 was one property - "centerTransform"). They specify if a center of an object should be used as an origin of transformation. When both of them are set to`true`, it replicates pre-1.0 behavior when objects were always scaled/rotated from the center. Since 1.0 origin of transformation is dynamic, which allows for finer control when scaling objects.

The last pair of new properties is "originX" and "originY". Set accordingly to "left" and "top" by default, they allow to change object's origin of transformation programatically. When you drag object's corners, it is these properties that change dynamically under the hood.

So when would we change them manually? For example, when working with text objects. When you change text dynamically, and the text box dimensions increase, "originX" and "originY" dictate where the box grows. So if you need to center text object, you would set originX to "center". To stick it to the right, you would set originX to "right". And so on. This behavior resembles "position: absolute" in CSS.

#### Canvas background and overlay

As you might remember from the 1st part, you can assign a color to fill entire canvas background. Just set any regular color value to "backgroundColor" property of canvas.

canvas.add(new fabric.Circle({ radius: 30, fill: '#f55', top: 100, left: 100 }));
canvas.backgroundColor = 'rgba(0,0,255,0.3)';
canvas.renderAll();

![](/article_assets/4_5.png)

You can go even further and assign an image as a background. You'll need to use `setBackgroundImage` method for that, passing url and an optiona completion callback.

canvas.add(new fabric.Circle({ radius: 30, fill: '#f55', top: 100, left: 100 }));
canvas.setBackgroundImage('../assets/pug.jpg', canvas.renderAll.bind(canvas));

Is important to note that while the property is called `backgroundImage` it can host any fabric object type. You can set a `fabric.Rect` to represent an artboard, or you can set a group of objects. Same goes for the below `overlayImage` or for the `backgroundColor` that can host any filler, like gradients or patterns.

![](/article_assets/4_6.png)

Finally, you can also set overlay image, in which case it will always appear on top of any objects rendered on canvas. Just use `setOverlayImage`, passing url and an optional completion callback.
```js
canvas.add(new fabric.Circle({ radius: 30, fill: '#f55', top: 100, left: 100 }));
canvas.setOverlayImage('../assets/jail\_cell\_bars.png', canvas.renderAll.bind(canvas));
```
![](/article_assets/4_7.png)

### Fabric on Node.js

One of the unique aspects of Fabric, is that it can work not just on a client, in a browser, but also on a server! This could be useful when you want to send data from a client and create an image of that data right on a server. Or if you simply want to use Fabric API from a console — for speed, convenience, or other reasons.

Let's take a look at how to set up Node environment and start Fabric.

Install [Node.js](https://nodejs.org/) 20 or later and the Node.js package for Fabric.
It includes the dependencies for rendering on the server.

```sh
npm install @fabricjs/node@7.5.0-beta.2
```

Create `helloworld.mjs` and run it with `node helloworld.mjs`:

```js
import { createWriteStream } from 'node:fs';
import * as fabric from '@fabricjs/node';

const canvas = new fabric.StaticCanvas(undefined, { width: 200, height: 200 });
const text = new fabric.FabricText('Hello world', {
  left: 100,
  top: 100,
  fill: '#f55',
  angle: 15
});
canvas.add(text);
canvas.renderAll();

canvas.createPNGStream().pipe(createWriteStream('helloworld.png'));
```
Opening helloworld.png reveals this:

![](/article_assets/4_11.png)

So what's going on here? Let's go over important parts of this code.

We import Fabric from `@fabricjs/node`, create a canvas and add a text object.
The Node.js version of `StaticCanvas` provides `createPNGStream()`, which returns a
[readable stream](https://nodejs.org/api/stream.html) that we can pipe into a file.

#### Node server and Fabric

For a local example, start a server that accepts Fabric JSON and sends back a PNG.
Only use trusted data in this example.

```js
import { createServer } from 'node:http';
import * as fabric from '@fabricjs/node';

createServer(async (request, response) => {
  const { searchParams } = new URL(request.url, 'http://localhost');
  const canvas = new fabric.StaticCanvas(undefined, { width: 200, height: 200 });
  try {
    const data = searchParams.get('data');
    if (!data) return response.writeHead(400).end();
    await canvas.loadFromJSON(data);
    canvas.renderAll();
    response.setHeader('Content-Type', 'image/png');
    canvas.createPNGStream().pipe(response);
  } catch {
    response.writeHead(400).end();
  }
}).listen(8124, '127.0.0.1');
```
Most of the code in this snippet should be already familiar. The gist of it is inside server response. We're creating Fabric canvas, loading JSON data onto it, rendering it, and streaming final result as server response.

To test it out, let's take the data for a green, slightly rotated rectangle:
```json
{"objects":[{"type":"rect","left":103.85,"top":98.85,"width":50,"height":50,"fill":"#9ae759","overlayFill":null,"stroke":null,"strokeWidth":1,"strokeDashArray":null,"scaleX":1.39,"scaleY":1.39,"angle":30,"flipX":false,"flipY":false,"opacity":0.8,"selectable":true,"hasControls":true,"hasBorders":true,"hasRotatingPoint":false,"transparentCorners":true,"perPixelTargetFind":false,"rx":0,"ry":0}],"background":"rgba(0, 0, 0, 0)"}
```
URI-encode it:
```
%7B"objects"%3A%5B%7B"type"%3A"rect"%2C"left"%3A103.85%2C"top"%3A98.85%2C"width"%3A50%2C"height"%3A50%2C"fill"%3A"%239ae759"%2C"overlayFill"%3Anull%2C"stroke"%3Anull%2C"strokeWidth"%3A1%2C"strokeDashArray"%3Anull%2C"scaleX"%3A1.39%2C"scaleY"%3A1.39%2C"angle"%3A30%2C"flipX"%3Afalse%2C"flipY"%3Afalse%2C"opacity"%3A0.8%2C"selectable"%3Atrue%2C"hasControls"%3Atrue%2C"hasBorders"%3Atrue%2C"hasRotatingPoint"%3Afalse%2C"transparentCorners"%3Atrue%2C"perPixelTargetFind"%3Afalse%2C"rx"%3A0%2C"ry"%3A0%7D%5D%2C"background"%3A"rgba(0%2C%200%2C%200%2C%200)"%7D
```
And pass to a server via a "data" query param. The immediate response, coming back with "image/png" Content-type, looks like this:

![](/article_assets/4_12.png)

As you can see, working with Fabric on a server is very easy and straightforward. Feel free to experiment with this snippet. Perhaps change canvas dimensions from within URL parameters, or modify client data before returning image as a response.

#### Custom fonts in Fabric on Node

Before we can use custom fonts in Fabric we need to load them first. In the browser (client-side) the most common way to load fonts is by using the [CSS3 @font-face rule](http://www.w3.org/TR/css3-fonts/#font-face-rule). In Fabric on Node (server-side) we can utilize the node-canvas **Font API**, which makes loading fonts a walk in the park.

Install `canvas` as a direct dependency with `npm install canvas` to use its font API.
Save this example as `customfont.mjs` and adjust the font paths to match your files.

```js
  import { createWriteStream } from 'node:fs';
  import { registerFont } from 'canvas';
  import * as fabric from '@fabricjs/node';

  registerFont('./test/fixtures/Ubuntu-Regular.ttf', {
    family: 'Ubuntu', weight: 'regular', style: 'normal'
  });
  registerFont('./test/fixtures/Ubuntu-Bold.ttf', {
    family: 'Ubuntu', weight: 'bold', style: 'normal'
  });
  registerFont('./test/fixtures/Ubuntu-Italic.ttf', {
    family: 'Ubuntu', weight: 'regular', style: 'italic'
  });
  registerFont('./test/fixtures/Ubuntu-BoldItalic.ttf', {
    family: 'Ubuntu', weight: 'bold', style: 'italic'
  });

  const canvas = new fabric.StaticCanvas(undefined, { width: 300, height: 250 });

  let text = new fabric.FabricText('regular', {
      left: 0,
      top: 50,
      fontFamily: 'Ubuntu'
  });
  canvas.add(text);

  text = new fabric.FabricText('bold', {
      left: 0,
      top: 100,
      fontFamily: 'Ubuntu',
      fontWeight: 'bold'
  });
  canvas.add(text);

  text = new fabric.FabricText('italic', {
      left: 0,
      top: 150,
      fontFamily: 'Ubuntu',
      fontStyle: 'italic'
  });
  canvas.add(text);

  text = new fabric.FabricText('bold italic', {
      left: 0,
      top: 200,
      fontFamily: 'Ubuntu',
      fontWeight: 'bold',
      fontStyle: 'italic'
  });
  canvas.add(text);
  canvas.renderAll();
  canvas.createPNGStream().pipe(createWriteStream('customfont.png'));
```
Running the example with `node customfont.mjs` creates an image (customfont.png) that looks like this:

![Custom fonts](/article_assets/4_16.png)

Call `registerFont()` with the file path and font properties for each face before creating the canvas.

Now we can use our font by setting the **fontFamily** property of `fabric.FabricText` objects to the font name. In combination with the **fontWeight** and **fontStyle** properties we are able to apply the font faces we've added. See [Part 2 (Text)](/fabric-intro-part-2/#text) for more info on these properties.
Note that the example shows how to use custom fonts when creating new text objects, but this also applies to text objects loaded via JSON.

And so this brings us to the end of the 4-part series on Fabric. I hope you're now equiped with enough knowledge to create something interesting, cool, useful, funny, challenging, exciting!