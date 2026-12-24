import { describe, it, expect, vi } from 'vitest';
import type { Gradient } from '../gradient';
import {
  Circle,
  loadSVGFromString,
  loadSVGFromURL,
  Path,
} from '../../../../fabric';
import { Rect } from '../shapes/Rect';
import { cos, sin } from '../util';
import { parseAttributes } from './parseAttributes';
import { parseStyleAttribute } from './parseStyleAttribute';
import { parseFontDeclaration } from './parseFontDeclaration';
import { parsePointsAttribute } from './parsePointsAttribute';
import { parseTransformAttribute } from './parseTransformAttribute';
import { getCSSRules } from './getCSSRules';
import type { CSSRules } from './typedefs';
import { recursivelyParseGradientsXlink } from './recursivelyParseGradientsXlink';
import { createSVGElement } from '../../../../test/utils';

const IMAGE_DATA_URL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

function makeElement() {
  return createSVGElement('path', {
    cx: 101,
    x: 102,
    cy: 103,
    y: 104,
    r: 105,
    opacity: 0.45,
    'fill-rule': 'foo',
    'stroke-width': 4,
  });
}

describe('fabric.Parser', () => {
  it('parseAttributes', () => {
    expect(parseAttributes).toBeDefined();

    const element = makeElement();
    const attributeNames =
      'cx cy x y r opacity fill-rule stroke-width transform fill fill-rule'.split(
        ' ',
      );
    const parsedAttributes = parseAttributes(element, attributeNames);

    expect(parsedAttributes).toEqual({
      left: 102,
      top: 104,
      radius: 105,
      opacity: 0.45,
      fillRule: 'foo',
      strokeWidth: 4,
    });
  });

  it('parseAttributesNoneValues', () => {
    const element = createSVGElement('path', {
      fill: 'none',
      stroke: 'none',
    });

    expect(parseAttributes(element, 'fill stroke'.split(' '))).toEqual({
      fill: '',
      stroke: '',
    });
  });

  it('parseAttributesFillRule', () => {
    const element = createSVGElement('path', {
      'fill-rule': 'evenodd',
    });

    expect(parseAttributes(element, ['fill-rule'])).toEqual({
      fillRule: 'evenodd',
    });
  });

  it('parseAttributesFillRuleWithoutTransformation', () => {
    const element = createSVGElement('path', {
      'fill-rule': 'inherit',
    });

    expect(parseAttributes(element, ['fill-rule'])).toEqual({
      fillRule: 'inherit',
    });
  });

  it('parseAttributesTransform', () => {
    const element = createSVGElement('path', {
      transform: 'translate(5, 10)',
    });
    expect(parseAttributes(element, ['transform'])).toEqual({
      transformMatrix: [1, 0, 0, 1, 5, 10],
    });
  });

  it('parseAttributesWithParent', () => {
    const element = createSVGElement('path', { x: '100' });
    const parent = createSVGElement('g', { y: '200' });
    const grandParent = createSVGElement('g', { fill: 'red' });

    parent.appendChild(element);
    grandParent.appendChild(parent);

    expect(parseAttributes(element, 'x y fill'.split(' '))).toEqual({
      fill: 'red',
      left: 100,
      top: 200,
    });
  });

  it('parseAttributesWithGrandParentSvg', () => {
    const element = createSVGElement('path', { x: '100' });
    const parent = createSVGElement('g', { y: '200' });
    const grandParent = createSVGElement('svg', {
      width: '600',
      height: '600',
    });

    parent.appendChild(element);
    grandParent.appendChild(parent);

    expect(parseAttributes(element, 'x y width height'.split(' '))).toEqual({
      left: 100,
      top: 200,
      width: 600,
      height: 600,
    });
  });

  it('parseAttributeFontValueStartWithFontSize', () => {
    const element = createSVGElement('path', {
      style: 'font: 15px arial, sans-serif;',
    });
    const styleObj = parseAttributes(element, ['font']);
    const expectedObject = {
      font: '15px arial, sans-serif',
      fontSize: 15,
      fontFamily: 'arial, sans-serif',
    };
    expect(styleObj).toEqual(expectedObject);
  });

  it('parseStyleAttribute', () => {
    const element = createSVGElement('path', {
      style: 'left:10px;top:22.3em;width:103.45pt;height:20%;',
    });
    const styleObj = parseStyleAttribute(element);
    // TODO: looks like this still fails with % values
    const expectedObject = {
      left: '10px',
      top: '22.3em',
      width: '103.45pt',
      height: '20%',
    };
    expect(styleObj).toEqual(expectedObject);
  });

  it('parseStyleAttribute with one pair', () => {
    const element = createSVGElement('path', { style: 'left:10px' });

    const expectedObject = {
      left: '10px',
    };
    expect(parseStyleAttribute(element)).toEqual(expectedObject);
  });

  it('parseStyleAttribute with trailing spaces', () => {
    const element = createSVGElement('path', {
      style: 'left:10px;  top:5px;  ',
    });

    const expectedObject = {
      left: '10px',
      top: '5px',
    };
    expect(parseStyleAttribute(element)).toEqual(expectedObject);
  });

  it('parseStyleAttribute with empty declarations', () => {
    const element = createSVGElement('path', {
      style: 'left:10px; ; top:5px; ;',
    });

    const expectedObject = {
      left: '10px',
      top: '5px',
    };
    expect(parseStyleAttribute(element)).toEqual(expectedObject);
  });

  it('parseStyleAttribute with a blank style', () => {
    const element = createSVGElement('path', { style: ' ' });

    expect(parseStyleAttribute(element)).toEqual({});
  });

  it('parseStyleAttribute with value normalization', () => {
    const element = createSVGElement('path', {
      style: 'fill:none;  stroke-dasharray: 2 0.4;',
    });

    const expectedObject = {
      fill: 'none',
      'stroke-dasharray': '2 0.4',
    };
    expect(parseStyleAttribute(element)).toEqual(expectedObject);
  });

  it('parseStyleAttribute with short font declaration', () => {
    const element = createSVGElement('path', {
      style: 'font: italic 12px Arial,Helvetica,sans-serif',
    });
    const styleObj = parseStyleAttribute(element);
    if (styleObj.font) {
      parseFontDeclaration(styleObj.font, styleObj);
    }
    const expectedObject = {
      font: 'italic 12px Arial,Helvetica,sans-serif',
      fontSize: 12,
      fontStyle: 'italic',
      fontFamily: 'Arial,Helvetica,sans-serif',
    };

    expect(styleObj).toEqual(expectedObject);

    //testing different unit
    element.setAttribute(
      'style',
      'font: italic 1.5em Arial,Helvetica,sans-serif',
    );
    const styleObj2 = parseStyleAttribute(element);
    if (styleObj2.font) {
      parseFontDeclaration(styleObj2.font, styleObj2);
    }
    const expectedObject2 = {
      font: 'italic 1.5em Arial,Helvetica,sans-serif',
      fontSize: 24,
      fontStyle: 'italic',
      fontFamily: 'Arial,Helvetica,sans-serif',
    };

    expect(styleObj2).toEqual(expectedObject2);
  });

  it('parseAttributes (style to have higher priority than attribute)', () => {
    const element = createSVGElement('path', {
      style: 'fill:red',
      fill: 'green',
    });

    const expectedObject = {
      fill: 'red',
    };
    expect(parseAttributes(element, Path.ATTRIBUTE_NAMES)).toEqual(
      expectedObject,
    );
  });

  it('parseAttributes stroke-opacity and fill-opacity', () => {
    const element = createSVGElement('path', {
      style: 'fill:rgb(100,200,50);fill-opacity:0.2;',
      stroke: 'green',
      'stroke-opacity': '0.5',
      fill: 'green',
    });

    const expectedObject = {
      fill: 'rgba(100,200,50,0.2)',
      stroke: 'rgba(0,128,0,0.5)',
      fillOpacity: 0.2,
      strokeOpacity: 0.5,
    };
    expect(parseAttributes(element, Path.ATTRIBUTE_NAMES)).toEqual(
      expectedObject,
    );
  });

  it('parse 0 attribute', () => {
    const element = createSVGElement('path', { opacity: 0 });

    const expectedObject = {
      opacity: 0,
    };
    expect(parseAttributes(element, Path.ATTRIBUTE_NAMES)).toEqual(
      expectedObject,
    );
  });

  it('parsePointsAttribute', () => {
    const element = createSVGElement('polygon', {
      points: '10,  12           20 ,22,  -0.52,0.001 2.3e2,2.3E-2, 10,-1     ',
    });

    const actualPoints = parsePointsAttribute(element.getAttribute('points'));

    expect(actualPoints[0].x).toBe(10);
    expect(actualPoints[0].y).toBe(12);

    expect(actualPoints[1].x).toBe(20);
    expect(actualPoints[1].y).toBe(22);

    expect(actualPoints[2].x).toBe(-0.52);
    expect(actualPoints[2].y).toBe(0.001);

    expect(actualPoints[3].x).toBe(2.3e2);
    expect(actualPoints[3].y).toBe(2.3e-2);

    expect(actualPoints[4].x).toBe(10);
    expect(actualPoints[4].y).toBe(-1);
  });

  it('parseTransformAttribute', () => {
    let parsedValue;

    const element = createSVGElement('path', {
      transform: 'translate(5,10)',
    });

    //'translate(-10,-20) scale(2) rotate(45) translate(5,10)'

    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([1, 0, 0, 1, 5, 10]);

    element.setAttribute('transform', 'translate(-10,-20)');
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([1, 0, 0, 1, -10, -20]);

    const ANGLE_DEG = 90;
    const ANGLE = (ANGLE_DEG * Math.PI) / 180;
    element.setAttribute('transform', 'rotate(' + ANGLE_DEG + ')');
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([
      cos(ANGLE),
      sin(ANGLE),
      -sin(ANGLE),
      cos(ANGLE),
      0,
      0,
    ]);

    element.setAttribute('transform', 'scale(3.5)');
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([3.5, 0, 0, 3.5, 0, 0]);

    element.setAttribute('transform', 'scale(2 13)');
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([2, 0, 0, 13, 0, 0]);

    element.setAttribute('transform', 'skewX(2)');
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([1, 0, 0.03492076949174773, 1, 0, 0]);

    element.setAttribute('transform', 'skewY(234.111)');
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([1, 1.3820043381762832, 0, 1, 0, 0]);

    element.setAttribute('transform', 'matrix(1,2,3.3,-4,5E1,6e-1)');
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([1, 2, 3.3, -4, 50, 0.6]);

    element.setAttribute('transform', 'translate(21,31) translate(11,22)');
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([1, 0, 0, 1, 32, 53]);

    element.setAttribute(
      'transform',
      'scale(2 13) translate(5,15) skewX(11.22)',
    );
    parsedValue = parseTransformAttribute(element.getAttribute('transform')!);
    expect(parsedValue).toEqual([2, 0, 0.3967362169237356, 13, 10, 195]);
  });

  it('parseNestedTransformAttribute', () => {
    const element = createSVGElement('path', {
      transform: 'translate(10 10)',
    });
    const parent = createSVGElement('g', { transform: 'translate(50)' });
    parent.appendChild(element);

    const parsedAttributes = parseAttributes(element, ['transform']);
    expect(parsedAttributes.transformMatrix).toEqual([1, 0, 0, 1, 60, 10]);
  });

  it('parseSVGFromString id polyfill', async () => {
    const string =
      '<?xml version="1.0" standalone="no"?><svg width="100%" height="100%" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<defs><rect id="myrect" width="300" height="100" style="fill:rgb(0,0,255);stroke-width:1;stroke:rgb(0,0,0)"/></defs>' +
      '<use xlink:href="#myrect" x="50" y="50" ></use>' +
      '</svg>';

    expect(loadSVGFromString).toBeDefined();

    const { objects } = await loadSVGFromString(string);
    const rect = objects[0];
    expect(rect!.constructor).toHaveProperty('type', 'Rect');
  });

  it('parseSVGFromString with gradient and fill url with quotes', async () => {
    const string =
      '<?xml version="1.0" encoding="utf-8"?>' +
      '<svg viewBox="0 0 1400 980" xmlns="http://www.w3.org/2000/svg" width="1400px" height="980px" version="1.1" >' +
      '<linearGradient id="SVGID_11_" gradientUnits="userSpaceOnUse" x1="702.4817" y1="66.4817" x2="825.5183" y2="189.5183">' +
      '<stop offset="0" style="stop-color:#FBB03B"/>' +
      '<stop offset="0.2209" style="stop-color:#FBAC3A"/>' +
      '<stop offset="0.4348" style="stop-color:#F9A037"/>' +
      '<stop offset="0.6458" style="stop-color:#F78D32"/>' +
      '<stop offset="0.8538" style="stop-color:#F4722A"/>' +
      '<stop offset="1" style="stop-color:#F15A24"/>' +
      '</linearGradient>' +
      '<path d="M 851 128 A 87 87 0 0 1 764 215 A 87 87 0 0 1 677 128 A 87 87 0 0 1 764 41 A 87 87 0 0 1 851 128 Z" class="st13" style="fill: url(\'#SVGID_11_\');"/>' +
      '<path d="M 851 128 A 87 87 0 0 1 764 215 A 87 87 0 0 1 677 128 A 87 87 0 0 1 764 41 A 87 87 0 0 1 851 128 Z" class="st13" style="fill: url(#SVGID_11_);"/>' +
      '<path d="M 851 128 A 87 87 0 0 1 764 215 A 87 87 0 0 1 677 128 A 87 87 0 0 1 764 41 A 87 87 0 0 1 851 128 Z" class="st13" style=\'fill: url("#SVGID_11_");\'/>' +
      '</svg>';

    const { objects } = await loadSVGFromString(string);
    expect(objects[0]!.fill).toHaveProperty('type', 'linear');
    expect(objects[1]!.fill).toHaveProperty('type', 'linear');
    expect(objects[2]!.fill).toHaveProperty('type', 'linear');
  });

  it('parseSVGFromString with gradients referenced by plain href', async () => {
    const string =
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<linearGradient id="units" gradientUnits="userSpaceOnUse"/>' +
      '<linearGradient id="href" x1="0" y1="0" x2="100" y2="0" href="#units">' +
      '<stop offset="0" stop-color="black"/><stop offset="1" stop-color="white"/>' +
      '</linearGradient>' +
      '<linearGradient id="base" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0">' +
      '<stop offset="0" stop-color="blue"/><stop offset="1" stop-color="yellow"/>' +
      '</linearGradient>' +
      '<linearGradient id="xlink" xlink:href="#base"/>' +
      '<linearGradient id="chain" href="#xlink"/>' +
      '<rect width="100" height="50" fill="url(#href)"/>' +
      '<rect width="100" height="50" fill="url(#chain)"/>' +
      '</svg>';

    const { objects } = await loadSVGFromString(string);
    const [inherited, chained] = objects.map(
      (object) => object!.fill as Gradient<'linear'>,
    );
    // gradientUnits comes from the gradient referenced with href
    expect(inherited.gradientUnits).toBe('pixels');
    expect(inherited.colorStops).toHaveLength(2);
    // href -> xlink:href chain brings both gradientUnits and stops
    expect(chained.gradientUnits).toBe('pixels');
    expect(chained.colorStops).toHaveLength(2);
  });

  it('discards repeated gradient links and retains local attributes', () => {
    const gradient = createSVGElement('linearGradient', { href: '#template' });
    const template = createSVGElement('linearGradient', {
      href: '#details',
      x1: 12,
    });
    const details = createSVGElement('linearGradient', {
      href: '#fallback',
      y1: 25,
    });
    const references = [template, details, template].values();
    recursivelyParseGradientsXlink(
      { getElementById: () => references.next().value ?? null },
      gradient,
    );

    expect(
      [gradient, template, details].map((el) => el.getAttribute('href')),
    ).toEqual([null, null, null]);
    expect(gradient.getAttribute('x1')).toBe('12');
    expect(gradient.getAttribute('y1')).toBeNull();
    expect(template.getAttribute('y1')).toBeNull();
    expect(details.getAttribute('y1')).toBe('25');
  });

  it('keeps local gradient data when a template is missing', async () => {
    const { objects, allElements } = await loadSVGFromString(`
      <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
        <defs>
          <linearGradient id="stops" href="#missing-units">
            <stop offset="0" stop-color="red"/>
          </linearGradient>
          <linearGradient id="units" xlink:href="#missing-stops" gradientUnits="userSpaceOnUse"/>
          <linearGradient id="copy" href="#stops"/>
        </defs>
        <rect width="10" height="10" fill="url(#stops)"/>
        <rect width="10" height="10" fill="url(#units)"/>
        <rect width="10" height="10" fill="url(#copy)"/>
      </svg>
    `);

    const [stops, units, copy] = objects.map(
      (object) => object!.fill as Gradient<'linear'>,
    );
    expect(stops.gradientUnits).toBe('percentage');
    expect(stops.colorStops).toHaveLength(1);
    expect(units.gradientUnits).toBe('pixels');
    expect(units.colorStops).toHaveLength(0);
    expect(copy.colorStops).toEqual(stops.colorStops);
    for (const element of allElements) {
      expect(element.hasAttribute('href')).toBe(false);
      expect(element.hasAttribute('xlink:href')).toBe(false);
    }
  });

  it('parseSVGFromString with xlink:href', async () => {
    const string =
      '<?xml version="1.0" standalone="no"?><svg width="100%" height="100%" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<defs><rect id="myrect" width="300" height="100" style="fill:rgb(0,0,255);stroke-width:1;stroke:rgb(0,0,0)"/></defs>' +
      '<use xlink:href="#myrect" x="50" y="50" ></use>' +
      '</svg>';

    expect(loadSVGFromString).toBeDefined();

    const { objects } = await loadSVGFromString(string);
    const rect = objects[0];
    expect(rect!.constructor).toHaveProperty('type', 'Rect');
  });

  it('parseSVGFromString with href', async () => {
    const string =
      '<?xml version="1.0" standalone="no"?><svg width="100%" height="100%" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<defs><rect id="myrect" width="300" height="100" style="fill:rgb(0,0,255);stroke-width:1;stroke:rgb(0,0,0)"/></defs>' +
      '<use href="#myrect" x="50" y="50" ></use>' +
      '</svg>';

    expect(loadSVGFromString).toBeDefined();

    const { objects } = await loadSVGFromString(string);
    const rect = objects[0]!;
    expect(rect.constructor).toHaveProperty('type', 'Rect');
  });

  it('parseSVGFromString nested opacity', async () => {
    const string =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<svg version="1.2" baseProfile="tiny" xml:id="svg-root" width="300" height="400" ' +
      'viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" ' +
      'xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:xe="http://www.w3.org/2001/xml-events">' +
      '<defs>' +
      '<style>' +
      '.cls-3{opacity:0.5;}' +
      '.cls-4{opacity:0.5;}' +
      '</style>' +
      '</defs>' +
      '<g fill="red" stroke="#000000" fill-opacity="0.5">' +
      '<circle cx="50" cy="50" r="50" fill-opacity="1" fill="rgba(255,0,0,0.3)" />' +
      '<circle cx="150" cy="50" r="50" fill="rgba(0,255,0,0.5)" />' +
      '<circle cx="50" cy="150" r="50" />' +
      '<circle cx="150" cy="150" r="50" fill-opacity="0.5" fill="rgb(0,0,255)" />' +
      '<circle cx="250" cy="50" r="50" fill-opacity="0.5" fill="rgba(0,0,255,0.5)" />' +
      '<circle cx="250" cy="150" r="50" fill-opacity="1" fill="rgb(0,0,255)" />' +
      '</g>' +
      '<g class="cls-3" transform="translate(0,200)">' +
      '<circle cx="50" cy="50" r="50" class="cls-4" fill="red" />' +
      '<circle cx="150" cy="50" r="50" fill="red" />' +
      '</g>' +
      '</svg>';

    const { objects } = await loadSVGFromString(string);
    expect(objects[0]).toHaveProperty('fill', 'rgba(255,0,0,0.3)');
    expect(objects[0]).toHaveProperty('fillOpacity', 1);
    expect(objects[1]).toHaveProperty('fill', 'rgba(0,255,0,0.25)');
    expect(objects[1]).toHaveProperty('fillOpacity', 0.5);
    expect(objects[2]).toHaveProperty('fill', 'rgba(255,0,0,0.5)');
    expect(objects[2]).toHaveProperty('fillOpacity', 0.5);
    expect(objects[3]).toHaveProperty('fill', 'rgba(0,0,255,0.5)');
    expect(objects[3]).toHaveProperty('fillOpacity', 0.5);
    expect(objects[4]).toHaveProperty('fill', 'rgba(0,0,255,0.25)');
    expect(objects[4]).toHaveProperty('fillOpacity', 0.5);
    expect(objects[5]).toHaveProperty('fill', 'rgba(0,0,255,1)');
    expect(objects[5]).toHaveProperty('fillOpacity', 1);
    expect(objects[6]).toHaveProperty('opacity', 0.25);
    expect(objects[7]).toHaveProperty('opacity', 0.5);
  });

  it('parseSVGFromString path fill-opacity with gradient', async () => {
    const string =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<svg version="1.2" baseProfile="tiny" xml:id="svg-root" width="300" height="400" ' +
      'viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" ' +
      'xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:xe="http://www.w3.org/2001/xml-events">' +
      '<linearGradient id="red-to-red">' +
      '<stop offset="0%" stop-color="#00ff00" stop-opacity="0.5"/>' +
      '<stop offset="100%" stop-color="#ff0000"/>' +
      '</linearGradient>' +
      '<path d="M 0 0 l 100 0 l 0 100 l -100 0 z" fill="url(#red-to-red)" fill-opacity="0.5"/>' +
      '</svg>';

    const { objects } = await loadSVGFromString(string);
    expect((objects[0]!.fill as Gradient<unknown>).colorStops[0].color).toBe(
      'rgba(255,0,0,0.5)',
    );
    expect((objects[0]!.fill as Gradient<unknown>).colorStops[1].color).toBe(
      'rgba(0,255,0,0.25)',
    );
  });

  it('parseSVGFromString with svg:namespace', async () => {
    const string =
      '<?xml version="1.0" standalone="no"?><svg width="100%" height="100%" version="1.1" xmlns:svg="http://www.w3.org/2000/svg" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<svg:defs><svg:rect id="myrect" width="300" height="100" style="fill:rgb(0,0,255);stroke-width:1;stroke:rgb(0,0,0)"/></svg:defs>' +
      '<svg:use xlink:href="#myrect" x="50" y="50" ></svg:use>' +
      '</svg>';

    expect(loadSVGFromString).toBeDefined();

    const { objects } = await loadSVGFromString(string);
    const rect = objects[0]!;
    expect(rect.constructor).toHaveProperty('type', 'Rect');
  });

  it('opacity attribute', async () => {
    const tagNames = [
      'Rect',
      'Path',
      'Circle',
      'Ellipse',
      'Polygon',
      'Polyline',
      'Text',
    ] as const;

    const tests = tagNames.map(async (tagName) => {
      const opacityValue = Math.random().toFixed(2); // NOSONAR: test opacity.
      const el = createSVGElement(tagName.toLowerCase(), {
        opacity: opacityValue,
      });

      const module = await import('../../../../fabric');
      const fabricClass = module[tagName];

      const obj = await fabricClass.fromElement(el, {});
      expect(obj.opacity).toBe(parseFloat(opacityValue));
    });

    await Promise.all(tests);
  });

  it('fill-opacity attribute with fill attribute', async () => {
    const opacityValue = Math.random().toFixed(2); // NOSONAR: test opacity.
    const el = createSVGElement('rect', {
      'fill-opacity': opacityValue,
      fill: '#FF0000',
    });

    const obj = await Rect.fromElement(el);

    expect(obj.fill).toBe(`rgba(255,0,0,${parseFloat(opacityValue)})`);
  });

  it('fill-opacity attribute without fill attribute', async () => {
    const opacityValue = Math.random().toFixed(2); // NOSONAR: test opacity.
    const el = createSVGElement('rect', {
      'fill-opacity': opacityValue,
    });

    const obj = await Rect.fromElement(el);

    expect(obj.fill).toBe(`rgba(0,0,0,${parseFloat(opacityValue)})`);
  });

  it('fill-opacity attribute with fill none', async () => {
    const opacityValue = Math.random().toFixed(2); // NOSONAR: test opacity.
    const el = createSVGElement('rect', {
      'fill-opacity': opacityValue,
      fill: 'none',
    });

    const obj = await Rect.fromElement(el);

    expect(obj.fill).toBe('');
  });

  it('stroke-opacity attribute with stroke attribute', async () => {
    const opacityValue = Math.random().toFixed(2); // NOSONAR: test opacity.
    const el = createSVGElement('rect', {
      'stroke-opacity': opacityValue,
      stroke: '#FF0000',
    });

    const obj = await Rect.fromElement(el);

    expect(obj.stroke).toBe(`rgba(255,0,0,${parseFloat(opacityValue)})`);
  });

  it('stroke-opacity attribute without stroke attribute', async () => {
    const opacityValue = Math.random().toFixed(2); // NOSONAR: test opacity.
    const el = createSVGElement('rect', {
      'stroke-opacity': opacityValue,
    });

    const obj = await Rect.fromElement(el);

    expect(obj.stroke).toBeNull();
  });

  it('stroke-opacity attribute with stroke none', async () => {
    const opacityValue = Math.random().toFixed(2); // NOSONAR: test opacity.
    const el = createSVGElement('rect', {
      'stroke-opacity': opacityValue,
      stroke: 'none',
    });

    const obj = await Rect.fromElement(el);

    expect(obj.stroke).toBe('');
  });

  it('getCssRule', () => {
    const rules: Record<PropertyKey, any> = {};
    // NOTE: We need to use a new fresh document here because vitest in browser mode already adds some stylesheets which pollutes the test
    const doc = globalThis.document.implementation.createHTMLDocument('');
    const svgUid = 'uniqueId';
    const styleElement = doc.createElement('style');

    styleElement.textContent =
      'g polygon.cls, rect {fill:#FF0000; stroke:#000000;stroke-width:0.25px;}\
    polygon.cls {fill:none;stroke:#0000FF;}';

    doc.body.appendChild(styleElement);

    const expectedObject = {
      'g polygon.cls': {
        fill: '#FF0000',
        stroke: '#000000',
        'stroke-width': '0.25px',
      },
      rect: {
        fill: '#FF0000',
        stroke: '#000000',
        'stroke-width': '0.25px',
      },
      'polygon.cls': {
        fill: 'none',
        stroke: '#0000FF',
      },
    };

    rules[svgUid] = getCSSRules(doc);
    expect(rules[svgUid]).toEqual(expectedObject);

    const elPolygon = createSVGElement('polygon', {
      points: '10,12 20,22',
      class: 'cls',
      svgUid: svgUid,
    });

    const style = parseAttributes(elPolygon, ['fill', 'stroke']);
    expect(style).toEqual({});

    // later rules win, also when the rules change between calls
    const cssRules: CSSRules = {
      '.cls': { fill: 'red' },
      polygon: { fill: 'blue' },
    };
    expect(parseAttributes(elPolygon, [], cssRules).fill).toBe('blue');
    delete cssRules['.cls'];
    cssRules['.cls'] = { fill: 'red' };
    expect(parseAttributes(elPolygon, [], cssRules).fill).toBe('red');

    styleElement.textContent = '\t\n';
    const reparse = getCSSRules(doc);
    expect(reparse).toEqual({});
  });

  it('getCssRule with same selectors', () => {
    expect(getCSSRules).toBeDefined();
    const rules: Record<PropertyKey, unknown> = {};
    // NOTE: We need to use a new fresh document here because vitest in browser mode already adds some stylesheets which pollutes the test
    const doc = globalThis.document.implementation.createHTMLDocument('');
    const svgUid = 'uniqueId';
    const styleElement = doc.createElement('style');

    styleElement.textContent =
      '.cls1,.cls2 { fill: #FF0000;} .cls1 { stroke: #00FF00;} .cls3,.cls1 { stroke-width: 3;}';

    doc.body.appendChild(styleElement);

    const expectedObject = {
      '.cls1': {
        fill: '#FF0000',
        stroke: '#00FF00',
        'stroke-width': '3',
      },
      '.cls2': {
        fill: '#FF0000',
      },
      '.cls3': {
        'stroke-width': '3',
      },
    };

    rules[svgUid] = getCSSRules(doc);
    expect(rules[svgUid]).toEqual(expectedObject);
  });

  it('parseSVGFromString with nested clippath', async () => {
    const string =
      '<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<clipPath id="b">' +
      '<rect id="c" transform="matrix(-1 -4.4884e-11 4.4884e-11 -1 128 55.312)" x="44" y="4" width="40" height="47.31"/>' +
      '</clipPath>' +
      '<g clip-path="url(#b)">' +
      '<clipPath id="i">' +
      '<polygon id="j" points="50.87 3.55 45.67 12.48 44.86 23.39 47.16 24.88 48.47 21.35 69.12 11.86 78.16 18.16 80.86 24.69 83.14 22.03 82.25 3.55"/>' +
      '</clipPath>' +
      '<g clip-path="url(#i)">' +
      '<path d="m59.09 7.55c-5.22 1.85-5.74-1.42-5.74-1.42-2.83 1.41-0.97 4.45-0.97 4.45s-2.87-0.21-4.1 2.27c-1.29 2.6-0.15 4.59-0.15 4.59s-2.76 1.75-1.68 4.95c0.72 2.12 2.87 2.97 2.87 2.97-0.26 4.57 1.18 6.79 1.18 6.79s1.79-7.85 1.62-9.05c0 0 3.3-0.66 7.05-2.8 2.53-1.45 4.26-3.15 7.11-3.79 4.33-0.98 5.3 2.16 5.3 2.16s4.01-0.77 5.22 4.8c0.5 2.29 0.71 6.12 0.98 8.45-0.02-0.2 1.49-2.72 1.75-5.28 0.1-0.95 1.54-3.26 1.97-4.99 0.94-3.75-0.29-6.7-0.88-7.58-1.07-1.61-3.61-3.83-5.52-3.51 0.1-2.04-1.51-3.94-3.45-4.59-5.29-1.8-11 1.02-12.56 1.58z" fill="none" stroke="#402720" stroke-miterlimit="10" stroke-width="2"/>' +
      '</g>' +
      '</g>' +
      '</svg>';

    const { objects } = await loadSVGFromString(string);
    expect(objects[0]!.clipPath!.constructor).toHaveProperty('type', 'Polygon');
    expect(objects[0]!.clipPath!.clipPath!.constructor).toHaveProperty(
      'type',
      'Rect',
    );
  });

  it('parseSVGFromString with missing clippath', async () => {
    const string =
      '<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<g clip-path="url(#i)">' +
      '<path d="m59.09 7.55c-5.22 1.85-5.74-1.42-5.74-1.42-2.83 1.41-0.97 4.45-0.97 4.45s-2.87-0.21-4.1 2.27c-1.29 2.6-0.15 4.59-0.15 4.59s-2.76 1.75-1.68 4.95c0.72 2.12 2.87 2.97 2.87 2.97-0.26 4.57 1.18 6.79 1.18 6.79s1.79-7.85 1.62-9.05c0 0 3.3-0.66 7.05-2.8 2.53-1.45 4.26-3.15 7.11-3.79 4.33-0.98 5.3 2.16 5.3 2.16s4.01-0.77 5.22 4.8c0.5 2.29 0.71 6.12 0.98 8.45-0.02-0.2 1.49-2.72 1.75-5.28 0.1-0.95 1.54-3.26 1.97-4.99 0.94-3.75-0.29-6.7-0.88-7.58-1.07-1.61-3.61-3.83-5.52-3.51 0.1-2.04-1.51-3.94-3.45-4.59-5.29-1.8-11 1.02-12.56 1.58z" fill="none" stroke="#402720" stroke-miterlimit="10" stroke-width="2"/>' +
      '</g>' +
      '</svg>';

    const { objects } = await loadSVGFromString(string);
    expect(objects[0]!.clipPath).toBeUndefined();
  });

  it('parseSVGFromString with empty <style/>', async () => {
    const string =
      '<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '  <style/>' +
      '  <rect width="10" height="10" />' +
      '</svg>';

    const { objects } = await loadSVGFromString(string);
    expect(objects[0]!.constructor).toHaveProperty('type', 'Rect');
  });

  it('parseSVGFromString with empty <use/>', async () => {
    const string =
      '<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<use/>' +
      '<rect width="10" height="10" />' +
      '</svg>';

    const { objects } = await loadSVGFromString(string);
    expect(objects[0]!.constructor).toHaveProperty('type', 'Rect');
  });

  it('parseSVGFromString with <use/> having base64 image href', async () => {
    const string =
      '<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<defs>' +
      `<image id="image" x="0" y="0" width="4346.7" height="4346.7" xlink:href="${IMAGE_DATA_URL}"/>` +
      '</defs>' +
      '<use xlink:href="#image"/>' +
      '<rect width="10" height="10" />' +
      '</svg>';

    const resourceValidator = vi.fn(async () => true);
    const { objects } = await loadSVGFromString(string, undefined, {
      resourceValidator,
    });
    expect(resourceValidator).toHaveBeenCalledWith(IMAGE_DATA_URL);
    expect(objects[0]!.constructor).toHaveProperty('type', 'Image');

    resourceValidator.mockResolvedValue(false);
    const denied = await loadSVGFromString(string, undefined, {
      resourceValidator,
    });
    expect(denied.objects).toEqual([null, expect.any(Rect)]);
  });

  it('validates the SVG URL before fetching and validates its embedded images', async () => {
    const svgUrl = 'https://example.test/shape.svg';
    const fetchSvg = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        `<svg xmlns="http://www.w3.org/2000/svg">
          <rect width="10" height="10"/>
          <image href="${IMAGE_DATA_URL}" width="1" height="1"/>
        </svg>`,
      ),
    );
    const resourceValidator = vi
      .fn((url: string) => url === svgUrl)
      .mockReturnValueOnce(false);

    const denied = await loadSVGFromURL(svgUrl, undefined, {
      resourceValidator,
    });
    expect(denied.objects).toEqual([]);
    expect(fetchSvg).not.toHaveBeenCalled();

    const allowed = await loadSVGFromURL(`\n ${svgUrl} `, undefined, {
      resourceValidator,
    });
    expect(fetchSvg).toHaveBeenCalledExactlyOnceWith(svgUrl, {
      signal: undefined,
    });
    expect(resourceValidator.mock.calls).toEqual([
      [svgUrl],
      [svgUrl],
      [IMAGE_DATA_URL],
    ]);
    expect(allowed.objects).toEqual([expect.any(Rect), null]);
  });

  it('keeps drawable clip path shapes when the validator skips an image', async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id="clip">
          <circle cx="5" cy="5" r="3"/>
          <image href="${IMAGE_DATA_URL}" width="1" height="1"/>
        </clipPath>
      </defs>
      <rect clip-path="url(#clip)" width="10" height="10"/>
    </svg>`;
    const resourceValidator = vi.fn(() => false);

    const { objects } = await loadSVGFromString(svg, undefined, {
      resourceValidator,
    });
    expect(resourceValidator).toHaveBeenCalledExactlyOnceWith(IMAGE_DATA_URL);
    expect(objects[0]?.clipPath).toBeInstanceOf(Circle);
  });
});
