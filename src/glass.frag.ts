export const vertexShader = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`

/**
 * A ribbon of glass bent into a "V". It lies nearly flat along the arms and twists edge-on through
 * the point. Around any pixel it is treated as a straight elliptical rod, so where a ray enters,
 * bounces and leaves can be solved exactly instead of searched for.
 */
export const fragmentShader = `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 resolution;
uniform float time;
uniform float reveal;
uniform mat3 lights; // turns a ray into the lights' space

const vec3 GROUND = vec3(.043, .044, .045);
const vec2 SECTION = vec2(.23, .062); // half width and half thickness of the ribbon
const float STEEP = 1.6;
const float BEND = .27;
const float BOTTOM = -.8;

float curve(float x) {
  return sqrt(STEEP * STEEP * x * x + BEND * BEND) - BEND + BOTTOM;
}

// The x of the point on the V closest to p.
float closest(vec2 p) {
  float side = p.x < 0. ? -1. : 1.;
  float x = side * max(0., (abs(p.x) + STEEP * (p.y - BOTTOM + .5 * BEND)) / (1. + STEEP * STEEP));
  for (int i = 0; i < 6; i++) {
    float root = sqrt(STEEP * STEEP * x * x + BEND * BEND);
    float g = STEEP * STEEP * x / root;
    float gg = STEEP * STEEP * BEND * BEND / (root * root * root);
    float off = root - BEND + BOTTOM - p.y;
    x -= clamp((x - p.x + off * g) / max(1. + g * g + off * gg, .35), -.12, .12);
  }
  return x;
}

float strip(vec3 ray, vec3 axis, float len, float width) {
  float facing = dot(ray, axis);
  if (facing <= 0.) return 0.;
  vec3 across = normalize(vec3(-axis.y, axis.x, 0.));
  vec2 q = vec2(dot(ray, across), dot(ray, cross(axis, across))) / max(facing, .01);
  float along = exp(-q.x * q.x / (len * len));
  return along * (.12 * exp(-2.5 * q.y * q.y) + .9 * exp(-q.y * q.y / (width * width))
    + 5. * exp(-q.y * q.y / (width * width * .03)));
}

vec3 studio(vec3 ray) {
  ray = lights * ray;
  return vec3(1.75, 1.8, 1.74) * strip(ray, vec3(.767, .595, -.24), 1.2, .3)
       + vec3(.5, .86, .74) * strip(ray, vec3(-.806, -.345, -.48), 1.4, .34)
       + vec3(1.1, .62, .68) * strip(ray, vec3(-.485, .728, .485), 1., .26);
}

float fresnel(float c) {
  return .045 + .955 * pow(clamp(1. - c, 0., 1.), 5.);
}

struct Rod { vec2 along, across; float twist, reach; };

Rod rodAt(float x) {
  Rod rod;
  float g = STEEP * STEEP * x / sqrt(STEEP * STEEP * x * x + BEND * BEND);
  rod.along = normalize(vec2(1., g));
  rod.across = vec2(-rod.along.y, rod.along.x);
  rod.twist = 1.571 + 1.2 * tanh(1.6 * x) + .16 * sin(time * .27 + x * 1.4);
  rod.reach = length(SECTION * vec2(cos(rod.twist), sin(rod.twist)));
  return rod;
}

// Light through the ribbon at u, from -1 on one edge to 1 on the other.
vec3 glass(Rod rod, float u, vec2 p) {
  float cs = cos(rod.twist), sn = sin(rod.twist);
  // Axes of the cross-section in space.
  vec3 wide = vec3(rod.across * cs, sn);
  vec3 thick = vec3(-rod.across * sn, cs);
  vec3 along = vec3(rod.along, 0.);

  // Front surface: the higher of the two points of the ellipse above u.
  float s = u * rod.reach;
  vec2 o = s * vec2(cs, -sn) / SECTION, d = vec2(sn, cs) / SECTION;
  float dd = dot(d, d), od = dot(o, d);
  vec2 hit = o + d * (-od + sqrt(max(od * od - dd * (dot(o, o) - 1.), 0.))) / dd;

  vec2 m = hit / SECTION;
  vec3 n = normalize(wide * m.x + thick * m.y);
  vec3 eye = normalize(vec3(p * .22, -1.));
  float f = fresnel(max(-dot(eye, n), 0.));
  vec3 light = f * studio(reflect(eye, n));
  vec3 ray = refract(eye, n, 1. / 1.55);
  vec3 through = vec3(1. - f);
  // Edge-on, later bounces crowd into lines thinner than a pixel.
  float folds = smoothstep(.09, .2, rod.reach);

  for (int i = 0; i < 2; i++) {
    vec2 v = vec2(dot(ray, wide), dot(ray, thick)) / SECTION;
    float t = max(-2. * dot(hit, v) / dot(v, v), 0.);
    hit += v * t;
    m = hit / SECTION;
    n = -normalize(wide * m.x + thick * m.y);
    through *= exp(-t * vec3(1.3, .5, .8));

    vec3 r = refract(ray, n, 1.547), b = refract(ray, n, 1.553);
    float c = -dot(r, n);
    float back = mix(1., fresnel(c), smoothstep(0., .4, c));
    vec3 warm = studio(r), cool = studio(b);
    light += through * (1. - back) * vec3(warm.r, .5 * (warm.g + cool.g), cool.b);
    through *= back * folds;
    ray = reflect(ray, n);
  }
  light *= 2.6;
  return pow(light / (1. + light), vec3(.9));
}

// The bright edge: a white-hot line that falls off green into the glass and rose into the air.
vec3 rim(Rod rod, float x, float s, float px) {
  float side = s < 0. ? -1. : 1.;
  float edge = abs(s) - rod.reach;
  vec2 facing = (lights * vec3(rod.across * side, 0.)).xy;
  float lit = .12 + .5 * pow(.5 + .5 * dot(facing, vec2(.45, .89)), 2.);
  float glint = (x - side * .34 - .3 * sin(time * .17 + side)) / .36;
  lit += 1.1 * exp(-glint * glint);
  float width = max(px * 1.1, .0028);
  vec3 light = vec3(1., 1.02, .99) * exp(-edge * edge / (width * width));
  light += edge < 0.
    ? vec3(.3, .62, .5) * (.5 * exp(edge * 55.) + .22 * exp(edge * 14.))
    : vec3(.85, .45, .42) * .4 * exp(-edge * 70.) + vec3(.4, .62, .55) * .07 * exp(-edge * 11.);
  return light * lit;
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  float scale = min(resolution.y * .44, resolution.x * .42);
  vec2 p = (gl_FragCoord.xy - .5 * resolution) / scale;
  float angle = -.2 + .025 * sin(time * .21);
  p = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * p;

  // Far from the V there is only the ground, so skip the rest.
  float grain = (hash(gl_FragCoord.xy) - .5) * .02;
  float line = abs(STEEP * abs(p.x) - p.y + BOTTOM) / sqrt(1. + STEEP * STEEP);
  if (line > .8 || p.y < BOTTOM - .6) {
    color = vec4(GROUND + grain, 1.);
    return;
  }

  float x = closest(p);
  Rod rod = rodAt(x);
  float s = dot(p - vec2(x, curve(x)), rod.across);
  float px = 1. / scale;
  float edge = abs(s) - rod.reach;
  vec3 light = vec3(0.);

  if (edge < px && abs(x) < 1.2) {
    // Reflections crowd together near the edge, so it gets more samples than the body.
    int count = edge > -.03 ? 4 : 2;
    float jitter = hash(gl_FragCoord.yx + 7.);
    for (int i = 0; i < count; i++) {
      float u = (s + ((float(i) + jitter) / float(count) - .5) * px * 1.8) / rod.reach;
      if (abs(u) < 1.) light += glass(rod, u, p);
    }
    light /= float(count);
  }
  light = light * .8 + rim(rod, x, s, px);

  // The arms dissolve towards their tips.
  light *= smoothstep(1.2, .5, abs(x));

  // On load, light runs down one arm and up the other.
  float behind = mix(-1.3, 1.9, reveal) - x;
  light *= smoothstep(0., .5, behind);
  light *= 1. + 1.8 * exp(-pow(behind - .25, 2.) * 18.) * (1. - reveal);

  vec3 rgb = GROUND + light * (1. - GROUND);
  rgb += grain;
  color = vec4(rgb, 1.);
}`
