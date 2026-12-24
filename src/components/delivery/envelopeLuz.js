/* eslint-disable */
// @ts-nocheck
// Luz do envelope: a mesma no estúdio de escolha, na chegada e na abertura.
import * as THREE from 'three';

export function iluminarEnvelope(renderer, scene, RoomEnvironment, sombras = true) {
  const pm = new THREE.PMREMGenerator(renderer), sala = new RoomEnvironment(); const env = pm.fromScene(sala, 0.04).texture; pm.dispose();
  scene.environment = env; scene.environmentIntensity = 0.42;
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xcdb8a0, 0.62));
  const key = new THREE.DirectionalLight(0xfff6ea, 1.5); key.position.set(-1.5, 2.6, 3); scene.add(key);
  if (sombras) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.8, bottom: -1.1, near: 0.5, far: 8 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.006; key.shadow.radius = 5; }
  const rim = new THREE.DirectionalLight(0xffd6de, 0.7); rim.position.set(3, 1.6, -2); scene.add(rim);
  return () => { env.dispose(); };
}
