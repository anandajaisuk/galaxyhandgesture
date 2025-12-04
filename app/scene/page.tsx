"use client";

import { useRef, useEffect, useState, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PointMaterial } from "@react-three/drei";
import * as THREE from "three";

interface HandPosition {
  x: number;
  y: number;
  z: number;
}

interface HandData {
  handPosition: HandPosition | null;
  fingerCount: number;
  handDetected: boolean;
}

// Custom Shader for Galaxy Particles
const galaxyVertexShader = `
  uniform float uTime;
  uniform float uSize;
  uniform float uExplosion; // 0.0 = galaxy, 1.0 = exploded
  uniform float uExplosionStartTime; // เวลาที่เริ่มระเบิด (-1 = ยังไม่เริ่ม)
  
  attribute float aScale;
  attribute vec3 aRandomness;
  attribute float aSpeed;
  attribute vec3 aColor;
  attribute vec3 aVelocity; // ทิศทางและความเร็วการเคลื่อนที่แบบสุ่มของแต่ละ particle
  
  varying vec3 vColor;
  varying float vTwinkle;
  
  void main() {
    vec3 pos = position;
    
    // Galaxy Spiral Logic
    float angle = atan(pos.x, pos.z);
    float distance = length(pos.xz);
    
    // คำนวณเวลาสำหรับการหมุน galaxy
    // เมื่อระเบิด: freeze การหมุนที่เวลา uExplosionStartTime
    // เมื่อไม่ระเบิด: หมุนตาม uTime ปกติ
    float rotationTime = uTime;
    if (uExplosionStartTime >= 0.0 && uExplosion > 0.01) {
      // Freeze rotation at explosion start time
      rotationTime = uExplosionStartTime;
    }
    
    float angleOffset = (1.0 - distance * 0.1) * rotationTime * aSpeed * 0.2;
    angle += angleOffset;
    
    float x = distance * sin(angle);
    float z = distance * cos(angle);
    
    // Base Galaxy Position (freeze เมื่อระเบิด)
    vec3 galaxyPos = vec3(x, pos.y, z);
    
    // ===============================
    // AMBIENT ANIMATION (เบาๆ เพื่อรักษารูปทรง spiral)
    // ===============================
    
    // Random phase สำหรับแต่ละ particle
    float phaseX = aRandomness.x * 6.28;
    float phaseY = aRandomness.y * 6.28;
    float phaseZ = aRandomness.z * 6.28;
    
    // 1. Gentle Floating - เคลื่อนที่เบาๆ
    float floatFreqX = 0.3 + aSpeed * 0.4;
    float floatFreqY = 0.4 + aSpeed * 0.5;
    float floatFreqZ = 0.25 + aSpeed * 0.4;
    float floatAmplitude = 0.08 + aScale * 0.04; // ลดลงมาก
    
    vec3 randomFloat = vec3(
      sin(uTime * floatFreqX + phaseX) * floatAmplitude,
      sin(uTime * floatFreqY + phaseY) * floatAmplitude * 0.8,
      sin(uTime * floatFreqZ + phaseZ) * floatAmplitude
    );
    
    // 2. Subtle Drift - เคลื่อนที่เบาๆ
    float driftAmount = 0.04 + aSpeed * 0.02; // ลดลงมาก
    vec3 chaoticDrift = vec3(
      sin(uTime * 0.5 + phaseX) * cos(uTime * 0.2 + phaseZ) * driftAmount,
      cos(uTime * 0.4 + phaseY) * sin(uTime * 0.3 + phaseX) * driftAmount * 0.5,
      sin(uTime * 0.45 + phaseZ) * cos(uTime * 0.35 + phaseY) * driftAmount
    );
    
    // 3. Breathing effect - เบาๆ
    float breathe = sin(uTime * 0.2) * 0.02; // ลดลง
    vec3 breatheOffset = normalize(galaxyPos + vec3(0.001)) * breathe * distance;
    
    // 4. Spiral wave animation - คลื่นวนเบาๆ
    float spiralWave = sin(distance * 1.5 - uTime * 1.0 + angle) * 0.03; // ลดลง
    
    // 5. Tiny Jitter - สั่นเบาๆ
    vec3 jitter = vec3(
      sin(uTime * 4.0 + phaseX * 3.0) * 0.015,
      cos(uTime * 3.5 + phaseY * 3.0) * 0.015,
      sin(uTime * 4.5 + phaseZ * 3.0) * 0.015
    );
    
    // รวม ambient animation - เบาๆ รักษารูปทรง spiral
    float ambientFactor = 0.7 + 0.3 * (1.0 - uExplosion);
    vec3 ambientAnimation = randomFloat + chaoticDrift + breatheOffset + vec3(0.0, spiralWave, 0.0) + jitter;
    galaxyPos += ambientAnimation * ambientFactor;
    
    // ===============================
    // EXPLOSION LOGIC
    // ===============================
    
    // คำนวณ elapsed time ตั้งแต่เริ่มระเบิด
    float explosionElapsedTime = 0.0;
    if (uExplosionStartTime >= 0.0) {
      explosionElapsedTime = max(0.0, uTime - uExplosionStartTime);
    }
    
    // ทิศทางการระเบิดออกจากจุดศูนย์กลาง + random direction
    vec3 explosionDirection = normalize(aRandomness + normalize(galaxyPos) * 0.5);
    
    // ระยะการระเบิด: เพิ่มขึ้นตามเวลาอย่างต่อเนื่อง
    float explosionSpeed = 25.0;
    float explosionDist = explosionElapsedTime * explosionSpeed;
    
    // เพิ่ม random movement + chaotic motion เมื่อระเบิด
    vec3 randomMovement = aVelocity * explosionElapsedTime * 15.0;
    
    // เพิ่ม chaotic wobble เมื่อระเบิด
    float wobbleIntensity = 2.0;
    vec3 chaosWobble = vec3(
      sin(uTime * 3.0 + aRandomness.x * 10.0) * wobbleIntensity,
      cos(uTime * 2.5 + aRandomness.y * 10.0) * wobbleIntensity,
      sin(uTime * 2.8 + aRandomness.z * 10.0) * wobbleIntensity
    );
    
    // คำนวณ offset การระเบิด (เคลื่อนที่ออกจาก galaxyPos)
    vec3 explosionOffset = explosionDirection * explosionDist + randomMovement + chaosWobble * uExplosion;
    
    // Final position: เพิ่ม explosion offset ตาม uExplosion factor
    vec3 finalPos = galaxyPos + explosionOffset * uExplosion;

    vec4 modelPosition = modelMatrix * vec4(finalPos, 1.0);
    vec4 viewPosition = viewMatrix * modelPosition;
    vec4 projectedPosition = projectionMatrix * viewPosition;
    
    gl_Position = projectedPosition;
    
    // ===============================
    // SIZE ANIMATION (Twinkling)
    // ===============================
    
    // Twinkle effect - แต่ละ particle กระพริบด้วยความถี่ต่างกัน
    float twinkleFreq = 2.0 + aSpeed * 3.0;
    float twinkle = 0.85 + 0.15 * sin(uTime * twinkleFreq + phaseX * 2.0);
    vTwinkle = twinkle;
    
    // Size attenuation
    float explosionSizeBoost = 1.0 + uExplosion * 0.5;
    float pulseSize = 1.0 + sin(uTime * 1.2) * 0.03 * ambientFactor;
    gl_PointSize = uSize * aScale * explosionSizeBoost * twinkle * pulseSize;
    gl_PointSize *= (1.0 / -viewPosition.z);
    
    // ===============================
    // COLOR ANIMATION (สีเดิม - แดงตรงกลาง)
    // ===============================
    
    // สีธรรมชาติ ไม่สว่างเกิน
    vec3 galaxyColor = aColor * 1.4; // ลดความสว่างลง
    // Subtle shimmer
    float colorShift = sin(uTime * 0.4 + phaseX) * 0.08;
    galaxyColor.r += colorShift * 0.1;
    galaxyColor.b += colorShift * 0.05;
    
    vec3 explosionColor = vec3(1.0, 0.5, 0.3); // สีส้มแดงอุ่นเมื่อระเบิด
    vColor = mix(galaxyColor, explosionColor, uExplosion * 0.7);
  }
`;

const galaxyFragmentShader = `
  varying vec3 vColor;
  varying float vTwinkle;
  
  void main() {
    // Circular particle soft edge
    float strength = distance(gl_PointCoord, vec2(0.5));
    strength = 1.0 - strength;
    strength = pow(strength, 3.5); // soft glow
    
    // Apply twinkle - ความสว่างปกติ
    vec3 color = vColor * 1.2 * vTwinkle;
    
    // Subtle glow halo
    float glow = 1.0 - distance(gl_PointCoord, vec2(0.5)) * 2.0;
    glow = max(0.0, glow);
    glow = pow(glow, 2.0) * 0.25;
    
    gl_FragColor = vec4(color + glow * vColor * 0.5, strength);
  }
`;

function GalaxySystem({ handPosition, fingerCount, handDetected }: { handPosition: HandPosition | null, fingerCount: number, handDetected: boolean }) {
  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  
  // State values for animation
  const explosionValue = useRef(0);
  const explosionStartTime = useRef<number | null>(null); // เก็บเวลาที่เริ่มระเบิด
  const rotationTarget = useRef({ x: 0, y: 0 });
  const currentRotation = useRef({ x: 0, y: 0 });

  // Generate Galaxy Geometry
  const parameters = useMemo(() => ({
    count: 200000,
    size: 0.02,
    radius: 12,
    branches: 5,
    spin: 1.2,
    randomness: 0.5,
    randomnessPower: 3,
  }), []);

  const { positions, colors, scales, randomness, speeds, velocities } = useMemo(() => {
    const { count, radius, branches, spin, randomness: rnd, randomnessPower } = parameters;
    
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const randomness = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const velocities = new Float32Array(count * 3);

    // Galaxy color palette - หลายสีเหมือน galaxy จริง
    const colorCore = new THREE.Color('#ffaa44');      // สีส้มทองที่แกนกลาง
    const colorInner = new THREE.Color('#ff6b9d');     // สีชมพูแดง
    const colorMid = new THREE.Color('#c084fc');       // สีม่วง
    const colorOuter = new THREE.Color('#3b82f6');     // สีน้ำเงิน
    const colorEdge = new THREE.Color('#06b6d4');      // สีฟ้าเทอร์ควอยซ์

    for(let i = 0; i < count; i++) {
      const i3 = i * 3;

      // Spiral Positioning
      const r = Math.random() * radius;
      const spinAngle = r * spin;
      const branchAngle = (i % branches) / branches * Math.PI * 2;

      const randomX = Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * rnd * r;
      // Spiral แบน แต่มี particles ฟุ้งในแกน Y ใกล้ศูนย์กลาง
      const ySpread = r < radius * 0.3 ? 0.6 : 0.2; // ใกล้กลางฟุ้งมากกว่า
      const randomY = Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * rnd * r * ySpread;
      const randomZ = Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * rnd * r;

      positions[i3] = Math.cos(branchAngle + spinAngle) * r + randomX;
      positions[i3+1] = randomY;
      positions[i3+2] = Math.sin(branchAngle + spinAngle) * r + randomZ;

      // Randomness direction for explosion
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      randomness[i3] = Math.sin(phi) * Math.cos(theta);
      randomness[i3+1] = Math.sin(phi) * Math.sin(theta);
      randomness[i3+2] = Math.cos(phi);

      // Galaxy color gradient - หลายสีตามระยะห่างจากศูนย์กลาง
      const t = r / radius; // 0 = center, 1 = edge
      const colorVariation = Math.random() * 0.3; // สีแตกต่างกันเล็กน้อย
      
      let mixedColor: THREE.Color;
      if (t < 0.15) {
        // Core - ส้มทอง
        mixedColor = colorCore.clone().lerp(colorInner, t / 0.15 + colorVariation);
      } else if (t < 0.35) {
        // Inner - ชมพูไปม่วง
        mixedColor = colorInner.clone().lerp(colorMid, (t - 0.15) / 0.2 + colorVariation * 0.5);
      } else if (t < 0.6) {
        // Mid - ม่วงไปน้ำเงิน
        mixedColor = colorMid.clone().lerp(colorOuter, (t - 0.35) / 0.25 + colorVariation * 0.3);
      } else {
        // Outer - น้ำเงินไปฟ้า
        mixedColor = colorOuter.clone().lerp(colorEdge, (t - 0.6) / 0.4 + colorVariation * 0.2);
      }

      // เพิ่มดาวสีขาวสว่างบางดวง
      if (Math.random() < 0.02) {
        mixedColor = new THREE.Color('#ffffff');
      }

      colors[i3] = mixedColor.r;
      colors[i3+1] = mixedColor.g;
      colors[i3+2] = mixedColor.b;

      // Variation
      scales[i] = Math.random();
      speeds[i] = Math.random();
      
      // Random velocity for explosion
      const velTheta = Math.random() * Math.PI * 2;
      const velPhi = Math.acos(2 * Math.random() - 1);
      const velSpeed = 0.5 + Math.random() * 1.5;
      velocities[i3] = Math.sin(velPhi) * Math.cos(velTheta) * velSpeed;
      velocities[i3+1] = Math.sin(velPhi) * Math.sin(velTheta) * velSpeed;
      velocities[i3+2] = Math.cos(velPhi) * velSpeed;
    }

    return { positions, colors, scales, randomness, speeds, velocities };
  }, [parameters]);

  useFrame((state, delta) => {
    if (!materialRef.current || !pointsRef.current) return;

    // Update Time
    materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;

    // Explosion Logic
    // If hand is open (>= 4 fingers), explode!
    // If hand is closed/fist (< 4 fingers) or no hand, implode/assemble
    let targetExplosion = 0;
    const isExploding = handPosition && handDetected && fingerCount >= 4;
    
    if (isExploding) {
        targetExplosion = 1.0; // Explode
        // เก็บเวลาที่เริ่มระเบิด (ครั้งแรกเท่านั้น)
        if (explosionStartTime.current === null) {
            explosionStartTime.current = state.clock.elapsedTime;
        }
    } else {
        targetExplosion = 0.0; // Assemble
        // Reset start time เฉพาะเมื่อ particles กลับมารวมตัวเกือบหมดแล้ว
        // เพื่อให้สามารถระเบิดใหม่ได้
        if (explosionValue.current < 0.05) {
            explosionStartTime.current = null;
        }
    }

    // Smooth transition for explosion
    // Explode FAST, implode slower
    const speed = targetExplosion > explosionValue.current ? 8.0 : 2.0;
    explosionValue.current += (targetExplosion - explosionValue.current) * speed * delta;
    
    // Clamp to prevent overshoot
    explosionValue.current = Math.max(0, Math.min(1, explosionValue.current));
    
    materialRef.current.uniforms.uExplosion.value = explosionValue.current;
    
    // ส่ง explosion start time ไปยัง shader (ใช้ -1 เมื่อยังไม่เริ่มระเบิด)
    materialRef.current.uniforms.uExplosionStartTime.value = explosionStartTime.current ?? -1.0;

    // ===============================
    // IDLE ROTATION - หมุนไปมาแบบสุ่ม (ไม่ไปทางเดียว!)
    // ===============================
    const time = state.clock.elapsedTime;
    const swayFactor = 1.0 - explosionValue.current * 0.5;
    
    // หมุนไปมาแบบ organic ด้วยหลาย sine waves ผสมกัน
    const swayX = (Math.sin(time * 0.3) * 0.4 + Math.sin(time * 0.7) * 0.2 + Math.sin(time * 0.13) * 0.15) * swayFactor;
    const swayY = (Math.sin(time * 0.2) * 0.5 + Math.cos(time * 0.5) * 0.3 + Math.sin(time * 0.11) * 0.2) * swayFactor;
    const swayZ = (Math.cos(time * 0.25) * 0.3 + Math.sin(time * 0.4) * 0.2) * swayFactor;

    // ===============================
    // HAND CONTROL ROTATION
    // ===============================
    const rotationInfluence = 1.0 - explosionValue.current * 0.5;
    
    if (handPosition && handDetected) {
        // Hand control - map hand position to rotation offset
        rotationTarget.current.x = (handPosition.y - 0.5) * Math.PI * 0.8 * rotationInfluence;
        rotationTarget.current.y = (handPosition.x - 0.5) * Math.PI * 1.2 * rotationInfluence;
    } else {
        // Smoothly return to neutral when no hand
        rotationTarget.current.x *= 0.98;
        rotationTarget.current.y *= 0.98;
    }

    // Smooth hand control rotation
    currentRotation.current.x += (rotationTarget.current.x - currentRotation.current.x) * 3.0 * delta;
    currentRotation.current.y += (rotationTarget.current.y - currentRotation.current.y) * 3.0 * delta;

    // Apply COMBINED rotation: sway + hand control
    pointsRef.current.rotation.x = swayX + currentRotation.current.x;
    pointsRef.current.rotation.y = swayY + currentRotation.current.y;
    pointsRef.current.rotation.z = swayZ;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aColor" args={[colors, 3]} />
        <bufferAttribute attach="attributes-aScale" args={[scales, 1]} />
        <bufferAttribute attach="attributes-aRandomness" args={[randomness, 3]} />
        <bufferAttribute attach="attributes-aSpeed" args={[speeds, 1]} />
        <bufferAttribute attach="attributes-aVelocity" args={[velocities, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexColors
        uniforms={{
          uTime: { value: 0 },
          uSize: { value: 40 * (typeof window !== 'undefined' ? window.devicePixelRatio : 1) }, // เพิ่มขนาดจุด
          uExplosion: { value: 0 },
          uExplosionStartTime: { value: -1.0 } // -1 = ยังไม่เริ่มระเบิด
        }}
        vertexShader={galaxyVertexShader}
        fragmentShader={galaxyFragmentShader}
      />
    </points>
  );
}

// Light beam lines - blue streaks radiating from center
function LightTube({ handPosition, handDetected }: { handPosition: HandPosition | null, handDetected: boolean }) {
    const groupRef = useRef<THREE.Group>(null);
    const linesRef = useRef<THREE.LineSegments>(null);
    const rotationTarget = useRef({ x: 0, y: 0 });
    const currentRotation = useRef({ x: 0, y: 0 });
    
    // Generate line segments - เส้นๆ เบลอ
    const { positions, colors } = useMemo(() => {
        const lineCount = 2000; // จำนวนเส้น
        const positions: number[] = [];
        const colors: number[] = [];
        
        for (let i = 0; i < lineCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            
            // เส้นยาวจากกลางออกไป - กรวยกว้าง
            const startY = (Math.random() - 0.5) * 2; // เริ่มใกล้กลาง
            const endY = startY + (Math.random() > 0.5 ? 1 : -1) * (3 + Math.random() * 6); // ยาวออกไป
            
            const coneSpread = 0.5;
            const startRadius = 0.1 + Math.abs(startY) * coneSpread * Math.random();
            const endRadius = 0.1 + Math.abs(endY) * coneSpread * (0.5 + Math.random() * 0.5);
            
            // Start point
            positions.push(
                Math.cos(angle) * startRadius,
                startY,
                Math.sin(angle) * startRadius
            );
            
            // End point
            positions.push(
                Math.cos(angle + (Math.random() - 0.5) * 0.3) * endRadius,
                endY,
                Math.sin(angle + (Math.random() - 0.5) * 0.3) * endRadius
            );
            
            // สีน้ำเงิน - สว่างที่ต้น จางที่ปลาย (ลด 50%)
            const brightness = (0.15 + Math.random() * 0.15) * 0.2;
            
            // Start color (สว่างกว่า)
            colors.push(brightness * 0.4, brightness * 0.7, brightness * 1.0);
            // End color (จางกว่า)
            colors.push(brightness * 0.2, brightness * 0.4, brightness * 0.6);
        }
        
        return { 
            positions: new Float32Array(positions), 
            colors: new Float32Array(colors) 
        };
    }, []);
    
    useFrame((state, delta) => {
        const time = state.clock.elapsedTime;
        
        if (groupRef.current) {
            const swayX = (Math.sin(time * 0.3) * 0.4 + Math.sin(time * 0.7) * 0.2 + Math.sin(time * 0.13) * 0.15);
            const swayY = (Math.sin(time * 0.2) * 0.5 + Math.cos(time * 0.5) * 0.3 + Math.sin(time * 0.11) * 0.2);
            const swayZ = (Math.cos(time * 0.25) * 0.3 + Math.sin(time * 0.4) * 0.2);
            
            if (handPosition && handDetected) {
                rotationTarget.current.x = (handPosition.y - 0.5) * Math.PI * 0.8;
                rotationTarget.current.y = (handPosition.x - 0.5) * Math.PI * 1.2;
            } else {
                rotationTarget.current.x *= 0.98;
                rotationTarget.current.y *= 0.98;
            }
            
            currentRotation.current.x += (rotationTarget.current.x - currentRotation.current.x) * 3.0 * delta;
            currentRotation.current.y += (rotationTarget.current.y - currentRotation.current.y) * 3.0 * delta;
            
            groupRef.current.rotation.x = swayX + currentRotation.current.x;
            groupRef.current.rotation.y = swayY + currentRotation.current.y;
            groupRef.current.rotation.z = swayZ;
        }
        
        if (linesRef.current) {
            linesRef.current.rotation.y += delta * 0.3;
        }
    });

    return (
        <group ref={groupRef}>
            <lineSegments ref={linesRef}>
                <bufferGeometry>
                    <bufferAttribute attach="attributes-position" args={[positions, 3]} />
                    <bufferAttribute attach="attributes-color" args={[colors, 3]} />
                </bufferGeometry>
                <lineBasicMaterial
                    vertexColors
                    transparent
                    opacity={0.3}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </lineSegments>
        </group>
    );
}

function BackgroundStars() {
    const starsRef = useRef<THREE.Points>(null);
    const { positions, colors } = useMemo(() => {
        const count = 5000;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        for(let i=0; i<count; i++) {
            const r = 40 + Math.random() * 60;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            positions[i*3] = r * Math.sin(phi) * Math.cos(theta);
            positions[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
            positions[i*3+2] = r * Math.cos(phi);
            
            // สีดาวหลากหลาย - ขาว, ฟ้า, ส้ม
            const starType = Math.random();
            if (starType < 0.7) {
                // White stars
                const brightness = 0.5 + Math.random() * 0.5;
                colors[i*3] = brightness;
                colors[i*3+1] = brightness;
                colors[i*3+2] = brightness;
            } else if (starType < 0.85) {
                // Blue stars
                colors[i*3] = 0.5 + Math.random() * 0.3;
                colors[i*3+1] = 0.6 + Math.random() * 0.4;
                colors[i*3+2] = 0.9 + Math.random() * 0.1;
            } else {
                // Orange/red stars
                colors[i*3] = 0.9 + Math.random() * 0.1;
                colors[i*3+1] = 0.5 + Math.random() * 0.3;
                colors[i*3+2] = 0.3 + Math.random() * 0.2;
            }
        }
        return { positions, colors };
    }, []);

    useFrame((state, delta) => {
        if (starsRef.current) {
            starsRef.current.rotation.y += delta * 0.01;
        }
    });

    return (
        <points ref={starsRef}>
            <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[positions, 3]} />
                <bufferAttribute attach="attributes-color" args={[colors, 3]} />
            </bufferGeometry>
            <PointMaterial
                transparent
                vertexColors
                size={0.1}
                sizeAttenuation
                depthWrite={false}
            />
        </points>
    )
}

// Camera Controller Component - Must be inside Canvas
function CameraController({ handPosition, handDetected }: { handPosition: HandPosition | null, handDetected: boolean }) {
    const { camera } = useThree();
    const targetZoom = useRef(12); // Default starting zoom

    useFrame((state, delta) => {
        if (handPosition && handDetected) {
            // Zoom based on hand distance (z)
            // Closer hand (z=1.2) -> zoom in (camera z small)
            // Far hand (z=0.2) -> zoom out (camera z large)
            // Hand z range: 0.2 (far) - 1.2 (close)
            
            // Mapping:
            // z = 0.2 -> camera = 25
            // z = 1.2 -> camera = 2
            
            targetZoom.current = 30.0 - (handPosition.z * 20.0); 
            // Clamp
            targetZoom.current = Math.max(5, Math.min(30, targetZoom.current));
        } else {
            // Smoothly return to default zoom
            targetZoom.current = 12;
        }

        // Smooth zoom
        camera.position.z += (targetZoom.current - camera.position.z) * 2.5 * delta;
        camera.lookAt(0, 0, 0);
    });

    return null;
}

export default function ScenePage() {
  const [handData, setHandData] = useState<HandData>({
    handPosition: null,
    fingerCount: 0,
    handDetected: false,
  });

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "handData") {
        setHandData({
          handPosition: event.data.handPosition,
          fingerCount: event.data.fingerCount,
          handDetected: event.data.handDetected,
        });
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return (
    <div style={{ 
      width: "100vw", 
      height: "100vh", 
      background: "#000005",
      overflow: "hidden",
    }}>
      <Canvas
        camera={{ position: [0, 0, 12], fov: 60 }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <color attach="background" args={["#000005"]} />
        
        {/* Move camera logic inside Canvas */}
        <CameraController handPosition={handData.handPosition} handDetected={handData.handDetected} />

        <LightTube handPosition={handData.handPosition} handDetected={handData.handDetected} />
        <GalaxySystem 
          handPosition={handData.handPosition} 
          fingerCount={handData.fingerCount}
          handDetected={handData.handDetected}
        />
        <BackgroundStars />
      </Canvas>

      {/* Debug overlay */}
      <div style={{
        position: "fixed",
        top: "10px",
        left: "10px",
        padding: "10px 15px",
        background: "rgba(0,0,0,0.7)",
        color: "#fff",
        fontFamily: "monospace",
        fontSize: "12px",
        borderRadius: "8px",
        zIndex: 100,
        lineHeight: 1.6,
      }}>
        <div style={{ color: handData.handDetected ? "#4ade80" : "#f87171" }}>
          Hand: {handData.handDetected ? "✓ DETECTED" : "✗ NOT DETECTED"}
        </div>
        <div>Fingers: {handData.fingerCount}</div>
        {handData.handPosition && (
          <>
            <div>X: {handData.handPosition.x.toFixed(2)}</div>
            <div>Y: {handData.handPosition.y.toFixed(2)}</div>
            <div>Z: {handData.handPosition.z.toFixed(2)}</div>
          </>
        )}
      </div>
    </div>
  );
}
