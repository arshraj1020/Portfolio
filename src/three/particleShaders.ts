// Custom GLSL for the particle field. Particles morph between three target
// buffers (sphere -> name -> scatter) driven by two uniforms, with a
// cursor-reactive displacement and soft round sprites.
//
// The field is ATMOSPHERE, not content. Peak brightness is deliberately low:
// additive blending means overlapping sprites sum toward white, so a per-sprite
// alpha that looks reasonable in isolation blows out wherever density is high —
// which is exactly where the assembled name sits.

export const particleVertex = /* glsl */ `
  uniform float uTime;
  uniform float uMorphA;   // 0..1 sphere -> name
  uniform float uMorphB;   // 0..1 name -> scatter
  uniform vec2  uPointer;  // smoothed cursor [-1..1]
  uniform float uPointerStrength;
  uniform float uSize;
  uniform float uReveal;   // 0..1 global fade-in of the field
  uniform float uIntensity; // 0..1 scroll-driven presence; low behind content
  uniform float uDrift;    // 0..1 ambient motion, 0 under reduced motion
  uniform float uFogNear;  // world depth where fading begins
  uniform float uFogFar;   // world depth where particles are fully faded

  attribute vec3 aName;    // target: assembled name
  attribute vec3 aScatter; // target: end scatter
  attribute float aSeed;

  varying float vAlpha;

  // easing
  float easeInOut(float t){ return t<0.5 ? 2.0*t*t : 1.0-pow(-2.0*t+2.0,2.0)/2.0; }

  void main() {
    vec3 sphere = position;
    vec3 named  = mix(sphere, aName, easeInOut(clamp(uMorphA,0.0,1.0)));
    vec3 pos    = mix(named, aScatter, easeInOut(clamp(uMorphB,0.0,1.0)));

    // ambient drift so nothing is ever perfectly static
    float t = uTime * 0.25 + aSeed * 6.2831;
    pos.x += sin(t) * 0.02 * (1.0 - uMorphA) * uDrift;
    pos.y += cos(t * 1.3) * 0.02 * (1.0 - uMorphA) * uDrift;

    // cursor push — realistic falloff.
    // Guard the length before dividing: normalize(vec2(0.0)) is undefined and
    // produces NaN particles right under the cursor on some drivers.
    vec2 toP = pos.xy - uPointer * 4.0;
    float d = max(length(toP), 1e-4);
    vec2 dir = toP / d;
    float push = uPointerStrength / (d * d + 0.6);
    pos.xy += dir * push;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    // Behind the camera -mv.z goes negative, which yields a negative point
    // size (undefined behaviour / flicker). Clamp the depth divisor.
    // The upper clamp is low on purpose: a few very near particles rendering as
    // large discs is what reads as "bright blobs" over text.
    float size = uSize * (0.6 + aSeed * 0.8);
    gl_PointSize = clamp(size * (300.0 / max(-mv.z, 0.1)), 1.0, 22.0);

    // Depth attenuation. Scene fog does not apply to a raw ShaderMaterial
    // unless the fog chunks are compiled in, so distance fading is done here
    // directly — it is what gives the field depth instead of a flat wall.
    float depth = -mv.z;
    float depthFade = 1.0 - smoothstep(uFogNear, uFogFar, depth);

    vAlpha = uReveal * uIntensity * depthFade * (0.22 + aSeed * 0.38);
  }
`;

export const particleFragment = /* glsl */ `
  precision mediump float;
  uniform vec3 uColorCore;
  uniform vec3 uColorEdge;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float r = length(uv);
    if (r > 0.5) discard;

    // A gentler falloff than a linear smoothstep: the previous curve put a hard
    // near-white centre on every sprite, and additively blending thousands of
    // those is what produced the glare behind headings.
    float soft = smoothstep(0.5, 0.0, r);
    soft *= soft;

    vec3 col = mix(uColorEdge, uColorCore, soft);
    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;
