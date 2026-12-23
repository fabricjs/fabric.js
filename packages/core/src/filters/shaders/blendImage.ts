import type { TBlendImageMode } from '../BlendImage';

export const fragmentSource: Record<TBlendImageMode, string> = {
  multiply: `
    precision highp float;
    uniform sampler2D uTexture;
    uniform sampler2D uImage;
    uniform float uAlpha;
    varying vec2 vTexCoord;
    varying vec2 vTexCoord2;
    void main() {
      vec4 color = texture2D(uTexture, vTexCoord);
      vec4 color2 = texture2D(uImage, vTexCoord2);
      // weigh the colors by opacity, or transparent pixels would darken the image
      float alpha1 = 1.0 - uAlpha;
      float weight = uAlpha * color2.a;
      float opacity = alpha1 + weight;
      color.rgb *= (alpha1 + weight * color2.rgb) / (opacity > 0.0 ? opacity : 1.0);
      color.a *= opacity;
      gl_FragColor = color;
    }
    `,
  mask: `
    precision highp float;
    uniform sampler2D uTexture;
    uniform sampler2D uImage;
    uniform float uAlpha;
    varying vec2 vTexCoord;
    varying vec2 vTexCoord2;
    void main() {
      vec4 color = texture2D(uTexture, vTexCoord);
      vec4 color2 = texture2D(uImage, vTexCoord2);
      color.a = mix(color.a, color2.a, uAlpha);
      gl_FragColor = color;
    }
    `,
} as const;

export const vertexSource = `
    attribute vec2 aPosition;
    varying vec2 vTexCoord;
    varying vec2 vTexCoord2;
    uniform mat3 uTransformMatrix;
    void main() {
      vTexCoord = aPosition;
      vTexCoord2 = (uTransformMatrix * vec3(aPosition, 1.0)).xy;
      gl_Position = vec4(aPosition * 2.0 - 1.0, 0.0, 1.0);
    }
    ` as const;
