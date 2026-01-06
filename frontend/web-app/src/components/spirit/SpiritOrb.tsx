'use client'

import { Sphere } from '@react-three/drei'
import { Canvas, extend, useFrame } from '@react-three/fiber'
import React, { useRef } from 'react'
import * as THREE from 'three'

import { OrbShaderMaterial } from './OrbShader'
import { useSpiritStore, selectEmotionVisual } from '@/store/spiritStore'
import type { SpiritState, SpiritEmotionVisual, SpiritEmotionAnimation } from '@/types/spirit'

extend({ OrbShaderMaterial })

interface OrbProps {
  primaryColor?: string
  secondaryColor?: string
  turbulence?: number
  intensity?: number
}

function OrbMesh({
  primaryColor = '#00ffff',
  secondaryColor = '#ff00ff',
  turbulence = 0.1,
  intensity = 1.0,
}: OrbProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const materialRef = useRef<any>(null)

  // Convert colors to THREE.Color
  const c1 = new THREE.Color(primaryColor)
  const c2 = new THREE.Color(secondaryColor)

  useFrame((_frameState, delta) => {
    if (materialRef.current) {
      materialRef.current.uTime += delta

      // Smoothly interpolate intensity
      materialRef.current.uIntensity = THREE.MathUtils.lerp(
        materialRef.current.uIntensity,
        intensity,
        delta * 2
      )

      // Smoothly interpolate turbulence
      materialRef.current.uTurbulence = THREE.MathUtils.lerp(
        materialRef.current.uTurbulence,
        turbulence,
        delta * 1.5
      )

      // Update colors
      materialRef.current.uColorPrimary.lerp(c1, delta * 2)
      materialRef.current.uColorSecondary.lerp(c2, delta * 2)
    }
  })

  return (
    <Sphere args={[1, 64, 64]} scale={1.5}>
      {/* eslint-disable react/no-unknown-property */}
      <orbShaderMaterial ref={materialRef} transparent={true} blending={THREE.AdditiveBlending} />
      {/* eslint-enable react/no-unknown-property */}
    </Sphere>
  )
}

// 视觉配置映射
const visualConfig: Record<SpiritState, OrbProps> = {
  dormant: { primaryColor: '#4a4a4a', secondaryColor: '#2a2a2a', turbulence: 0.1, intensity: 0.5 },
  monitoring: {
    primaryColor: '#00ffff',
    secondaryColor: '#0088ff',
    turbulence: 0.3,
    intensity: 1.0,
  },
  analyzing: {
    primaryColor: '#a020f0',
    secondaryColor: '#00ffff',
    turbulence: 1.2,
    intensity: 1.5,
  },
  executing: {
    primaryColor: '#00ff00',
    secondaryColor: '#ccff00',
    turbulence: 0.8,
    intensity: 1.8,
  },
  alerting: { primaryColor: '#ffaa00', secondaryColor: '#ff4400', turbulence: 2.0, intensity: 2.0 },
  error: { primaryColor: '#ff0000', secondaryColor: '#550000', turbulence: 0.1, intensity: 0.8 },
}

const animationToTurbulence: Record<SpiritEmotionAnimation, number> = {
  pulse: 0.3,
  wave: 0.8,
  bounce: 1.2,
  shake: 2.0,
  glow: 0.5,
  none: 0.1,
}

function emotionVisualToOrbProps(visual: SpiritEmotionVisual): OrbProps {
  return {
    primaryColor: visual.color_primary,
    secondaryColor: visual.color_secondary,
    turbulence: animationToTurbulence[visual.animation] * visual.intensity,
    intensity: 0.8 + visual.intensity,
  }
}

interface SpiritOrbProps {
  className?: string
  // 允许外部覆盖状态和颜色 (用于 ChatInterface 等场景)
  state?: SpiritState | string
  primaryColor?: string
  secondaryColor?: string
  turbulence?: number
  intensity?: number
}

export function SpiritOrb({
  className,
  state,
  primaryColor,
  secondaryColor,
  turbulence,
  intensity,
}: SpiritOrbProps) {
  const storeState = useSpiritStore((s) => s.currentState)
  const emotionVisual = useSpiritStore(selectEmotionVisual)

  const currentState = (state as SpiritState) || storeState

  let baseConfig: OrbProps
  if (emotionVisual && !state) {
    baseConfig = emotionVisualToOrbProps(emotionVisual)
  } else {
    baseConfig = visualConfig[currentState] || visualConfig.dormant
  }

  const config = {
    primaryColor: primaryColor || baseConfig.primaryColor,
    secondaryColor: secondaryColor || baseConfig.secondaryColor,
    turbulence: turbulence ?? baseConfig.turbulence,
    intensity: intensity ?? baseConfig.intensity,
  }

  return (
    <div className={className}>
      <Canvas camera={{ position: [0, 0, 3], fov: 45 }} gl={{ alpha: true, antialias: true }}>
        {/* eslint-disable-next-line react/no-unknown-property */}
        <ambientLight intensity={0.5} />
        <OrbMesh
          primaryColor={config.primaryColor}
          secondaryColor={config.secondaryColor}
          turbulence={config.turbulence}
          intensity={config.intensity}
        />
      </Canvas>
    </div>
  )
}
