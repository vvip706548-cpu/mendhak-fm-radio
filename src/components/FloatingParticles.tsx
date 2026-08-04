import React, { useMemo } from 'react';
import { motion } from 'motion/react';

interface Particle {
  id: number;
  emoji: string;
  size: number;
  left: number;
  duration: number;
  delay: number;
  opacity: number;
}

interface FloatingParticlesProps {
  count?: number;
  enabled?: boolean;
}

const PARTICLE_EMOJIS = ['💖', '✨', '🌸', '💫', '🧸', '💕', '⭐', '🎈'];

export const FloatingParticles: React.FC<FloatingParticlesProps> = ({
  count = 14,
  enabled = true,
}) => {
  const particles = useMemo<Particle[]>(() => {
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      emoji: PARTICLE_EMOJIS[i % PARTICLE_EMOJIS.length],
      size: Math.floor(Math.random() * 12) + 14, // 14px to 26px
      left: Math.floor(Math.random() * 95), // 0% to 95%
      duration: Math.floor(Math.random() * 10) + 12, // 12s to 22s
      delay: Math.random() * 8, // 0s to 8s
      opacity: Math.random() * 0.4 + 0.3, // 0.3 to 0.7
    }));
  }, [count]);

  if (!enabled) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute select-none"
          style={{
            left: `${p.left}%`,
            fontSize: `${p.size}px`,
            opacity: p.opacity,
            bottom: '-40px',
          }}
          animate={{
            y: ['0vh', '-110vh'],
            x: [0, Math.sin(p.id) * 35, Math.cos(p.id) * -35, 0],
            rotate: [0, 15, -15, 0],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
        >
          {p.emoji}
        </motion.div>
      ))}
    </div>
  );
};
