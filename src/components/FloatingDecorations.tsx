import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';

interface FloatingItem {
  id: number;
  emoji: string;
  left: number; // percentage
  top: number; // percentage
  size: number; // px
  duration: number; // seconds
  delay: number; // seconds
  drift: number; // px
}

const DECORATION_EMOJIS = ['🐸', '🐥', '❤️', '💛', '✨', '🌸'];

export const FloatingDecorations: React.FC = () => {
  const [items, setItems] = useState<FloatingItem[]>([]);

  useEffect(() => {
    const generated: FloatingItem[] = [];
    // Generate 16 subtle floating items spread across background
    for (let i = 0; i < 16; i++) {
      generated.push({
        id: i,
        emoji: DECORATION_EMOJIS[i % DECORATION_EMOJIS.length],
        left: Math.random() * 90 + 5, // 5% to 95%
        top: Math.random() * 85 + 5,  // 5% to 90%
        size: Math.floor(Math.random() * 12) + 16, // 16px - 28px
        duration: Math.random() * 6 + 7, // 7s - 13s
        delay: Math.random() * 5,
        drift: Math.random() * 20 - 10
      });
    }
    setItems(generated);
  }, []);

  const handleDecorationTap = (e: React.MouseEvent, emoji: string) => {
    // Burst hearts around tap position
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;

    confetti({
      particleCount: 12,
      spread: 50,
      origin: { x, y },
      shapes: ['star', 'circle'],
      colors: ['#FFD6E7', '#FFF3B0', '#FF9A9A', '#D8F3DC'],
      scalar: 0.8,
    });
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none">
      {items.map((item) => (
        <motion.div
          key={item.id}
          className="absolute pointer-events-auto cursor-pointer opacity-75 hover:opacity-100 transition-opacity"
          style={{
            left: `${item.left}%`,
            top: `${item.top}%`,
            fontSize: `${item.size}px`,
          }}
          initial={{ y: 0, x: 0, opacity: 0.4, scale: 0.9 }}
          animate={{
            y: [-12, 12, -12],
            x: [-item.drift, item.drift, -item.drift],
            rotate: [-6, 6, -6],
            opacity: [0.4, 0.85, 0.4],
            scale: [0.95, 1.08, 0.95]
          }}
          transition={{
            duration: item.duration,
            delay: item.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          onClick={(e) => handleDecorationTap(e, item.emoji)}
          whileHover={{ scale: 1.3, rotate: 12 }}
          whileTap={{ scale: 0.8 }}
        >
          {item.emoji}
        </motion.div>
      ))}
    </div>
  );
};
