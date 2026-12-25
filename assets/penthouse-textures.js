/**
 * Add a lightweight procedural finish to penthouse surfaces.
 * It uses world-space sampling, so batched furniture and architectural solids
 * keep their texture without per-object UV maps or extra texture uploads.
 */
export function texturePenthouseMaterial(material, surface = 'structure', room = 0, section = 'penthouse') {
  const previousCompile = material.onBeforeCompile;
  const previousCacheKey = material.customProgramCacheKey?.bind(material);

  material.onBeforeCompile = shader => {
    previousCompile?.(shader);
    shader.uniforms.penthouseTextureRole = { value: ['structure', 'equipment', 'ink', 'glass'].indexOf(surface) };
    shader.uniforms.penthouseTextureRoom = { value: room };
    shader.uniforms.penthouseTextureSection = { value: ['penthouse', 'about', 'projects', 'experience', 'resume', 'contact'].indexOf(section) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPenthousePosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPenthousePosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `
      varying vec3 vPenthousePosition;
      uniform int penthouseTextureRole;
      uniform float penthouseTextureRoom;
      uniform float penthouseTextureSection;
      float penthouseHash(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      vec3 penthouseFinish(vec3 color, vec3 position, vec3 normal, vec3 viewDirection) {
        vec3 cell = floor(position * 11.0);
        float grain = penthouseHash(cell);
        float fine = penthouseHash(floor(position * 47.0));
        float broad = penthouseHash(floor(position * 2.25 + vec3(penthouseTextureRoom * 1.7 + penthouseTextureSection * 5.3)));
        float weave = sin(position.x * 82.0) * sin(position.z * 82.0);

        if (penthouseTextureRole == 0) {
          float rings = sin((position.x + position.z * 0.38) * 19.0 + broad * 2.0);
          float wood = smoothstep(-0.15, 0.82, rings) * 0.11;
          color *= 0.84 + grain * 0.18 + broad * 0.07 - wood;
        } else if (penthouseTextureRole == 1) {
          float woven = weave * 0.018;
          float rub = sin((position.x - position.z) * 34.0) * 0.018;
          color *= 0.82 + fine * 0.12 + broad * 0.10 + woven + rub;
        } else if (penthouseTextureRole == 2) {
          float brushed = sin(position.y * 74.0 + broad * 2.0) * 0.035;
          color *= 0.78 + grain * 0.10 + fine * 0.06 + brushed;
        } else {
          float sheen = pow(max(dot(normal, normalize(viewDirection)), 0.0), 7.0);
          color *= 0.86 + fine * 0.11 + broad * 0.08;
          color += sheen * vec3(0.10, 0.11, 0.12);
        }
        return clamp(color, 0.0, 1.0);
      }
      ${shader.fragmentShader}`
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = penthouseFinish(diffuseColor.rgb, vPenthousePosition, normalize(vNormal), normalize(vViewPosition));');
  };

  material.customProgramCacheKey = () => {
    const base = previousCacheKey ? previousCacheKey() : 'lambert';
    return `${base}-penthouse-realistic-v1-${section}-${surface}-${room}`;
  };
  material.needsUpdate = true;
  return material;
}
