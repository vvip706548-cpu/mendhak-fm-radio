import React, { useEffect, useRef } from 'react';
import { Sun, Cloud, Flame, Moon, Clock, Sparkles } from 'lucide-react';
import { useTimeTheme, TimeThemeMode, TIME_THEME_DETAILS, TimePeriod } from '../context/TimeThemeContext';

interface AnimatedRadioBackgroundProps {
  opacity?: number;
  allowThemeSwitch?: boolean;
}

export const AnimatedRadioBackground: React.FC<AnimatedRadioBackgroundProps> = ({
  opacity = 0.25,
  allowThemeSwitch = true,
}) => {
  const { mode, setMode, activePeriod, activeTheme, isAuto } = useTimeTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shootingStarRef = useRef<{ x: number; y: number; length: number; speed: number; alpha: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    const isMobile = window.innerWidth < 640;
    const particleMultiplier = isMobile ? 0.6 : 1;

    let particles: any[] = [];

    const initParticles = () => {
      particles = [];
      const themeType = activeTheme.canvasTheme;

      if (themeType === 'sunlight') {
        // Morning Soft Yellow Sky - Dust motes & soft sunbeams
        const count = Math.floor(35 * particleMultiplier);
        for (let i = 0; i < count; i++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            radius: Math.random() * 3 + 1,
            vy: -Math.random() * 0.4 - 0.1,
            vx: Math.random() * 0.3 - 0.15,
            pulse: Math.random() * Math.PI * 2,
            color: Math.random() > 0.4 ? '#FFE082' : '#FFF59D',
          });
        }
      } else if (themeType === 'clouds') {
        // Afternoon Warm Cream - Floating fluffy soft clouds & warm petals
        const count = Math.floor(25 * particleMultiplier);
        for (let i = 0; i < count; i++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            radius: Math.random() * 4 + 2,
            vy: Math.random() * 0.3 + 0.1,
            vx: Math.random() * 0.4 - 0.2,
            sway: Math.random() * Math.PI * 2,
            color: Math.random() > 0.5 ? '#FFF3B0' : '#FFD6E7',
          });
        }
      } else if (themeType === 'fireflies') {
        // Golden Orange Evening - Glowing fireflies & warm sunset embers
        const count = Math.floor(35 * particleMultiplier);
        for (let i = 0; i < count; i++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            radius: Math.random() * 2.8 + 1.2,
            vx: (Math.random() - 0.5) * 0.5,
            vy: (Math.random() - 0.5) * 0.5,
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: 0.02 + Math.random() * 0.03,
            color: Math.random() > 0.3 ? '#F97316' : '#FBBF24',
          });
        }
      } else if (themeType === 'moonlight') {
        // Dark Pastel Blue Night - Twinkling Stars & Moonlight glow
        const count = Math.floor(70 * particleMultiplier);
        for (let i = 0; i < count; i++) {
          particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            radius: Math.random() * 2 + 0.5,
            alpha: Math.random(),
            twinkleSpeed: 0.015 + Math.random() * 0.025,
            isCross: Math.random() > 0.85,
          });
        }
      }
    };

    initParticles();

    // Main render loop
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const themeType = activeTheme.canvasTheme;

      if (themeType === 'sunlight') {
        // Sun Ray glow top-left
        const sunGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, Math.max(width, height) * 0.7);
        sunGrad.addColorStop(0, 'rgba(255, 235, 130, 0.4)');
        sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, width, height);

        // Floating sun motes
        particles.forEach((p) => {
          p.y += p.vy;
          p.x += p.vx;
          p.pulse += 0.02;

          if (p.y < -10) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }

          const currentAlpha = 0.3 + 0.6 * Math.abs(Math.sin(p.pulse));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = currentAlpha;
          ctx.fill();
        });
      } else if (themeType === 'clouds') {
        // Soft warm cream glow
        particles.forEach((p) => {
          p.y += p.vy;
          p.sway += 0.015;
          p.x += Math.sin(p.sway) * 0.5;

          if (p.y > height + 10) {
            p.y = -10;
            p.x = Math.random() * width;
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.5;
          ctx.fill();
        });
      } else if (themeType === 'fireflies') {
        // Sunset radial glow
        const sunsetGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.9,
          20,
          width * 0.5,
          height * 0.9,
          Math.max(width, height) * 0.8
        );
        sunsetGrad.addColorStop(0, 'rgba(251, 146, 60, 0.3)');
        sunsetGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sunsetGrad;
        ctx.fillRect(0, 0, width, height);

        particles.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.pulse += p.pulseSpeed;

          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;

          const currentAlpha = 0.3 + 0.7 * Math.sin(p.pulse);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = currentAlpha;
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          ctx.fill();
        });
        ctx.shadowBlur = 0;
      } else if (themeType === 'moonlight') {
        // Ethereal Moon Glow gradient top right
        const moonGrad = ctx.createRadialGradient(
          width * 0.85,
          height * 0.15,
          10,
          width * 0.85,
          height * 0.15,
          Math.max(width, height) * 0.75
        );
        moonGrad.addColorStop(0, 'rgba(129, 140, 248, 0.35)');
        moonGrad.addColorStop(0.5, 'rgba(30, 41, 59, 0.15)');
        moonGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = moonGrad;
        ctx.fillRect(0, 0, width, height);

        // Twinkling stars
        particles.forEach((p) => {
          p.alpha += p.twinkleSpeed;
          const currentAlpha = 0.2 + 0.8 * Math.abs(Math.sin(p.alpha));

          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = currentAlpha;

          if (p.isCross) {
            // Draw cross star flare
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(255, 255, 255, ' + currentAlpha * 0.7 + ')';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x - p.radius * 2.5, p.y);
            ctx.lineTo(p.x + p.radius * 2.5, p.y);
            ctx.moveTo(p.x, p.y - p.radius * 2.5);
            ctx.lineTo(p.x, p.y + p.radius * 2.5);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // Shooting Star Animation
        if (!shootingStarRef.current && Math.random() < 0.012) {
          shootingStarRef.current = {
            x: Math.random() * width * 0.7,
            y: Math.random() * height * 0.35,
            length: Math.random() * 90 + 50,
            speed: Math.random() * 7 + 6,
            alpha: 1,
          };
        }

        if (shootingStarRef.current) {
          const st = shootingStarRef.current;
          st.x += st.speed;
          st.y += st.speed * 0.45;
          st.alpha -= 0.02;

          if (st.alpha > 0) {
            const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.length, st.y - st.length * 0.45);
            grad.addColorStop(0, 'rgba(255, 255, 255, ' + Math.max(0, st.alpha) + ')');
            grad.addColorStop(1, 'rgba(129, 140, 248, 0)');

            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(st.x, st.y);
            ctx.lineTo(st.x - st.length, st.y - st.length * 0.45);
            ctx.stroke();
          } else {
            shootingStarRef.current = null;
          }
        }
      }

      ctx.globalAlpha = 1;
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [activeTheme]);

  const modesList: { id: TimeThemeMode; label: string; icon: any; periodKey?: TimePeriod }[] = [
    { id: 'auto', label: 'Auto (Time-based)', icon: Clock },
    { id: 'morning', label: 'Morning Sky', icon: Sun, periodKey: 'morning' },
    { id: 'afternoon', label: 'Afternoon Warmth', icon: Cloud, periodKey: 'afternoon' },
    { id: 'evening', label: 'Golden Evening', icon: Flame, periodKey: 'evening' },
    { id: 'night', label: 'Starlight Night', icon: Moon, periodKey: 'night' },
  ];

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none">
      {/* Smoothly animated background gradient layer */}
      <div
        className={`absolute inset-0 w-full h-full transition-all duration-1000 ease-in-out ${activeTheme.gradientClass}`}
      />

      {/* Canvas particle effect layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-1000"
        style={{ opacity }}
      />

      {/* Interactive Time Theme Selector Badge at bottom corner */}
      {allowThemeSwitch && (
        <div className="absolute bottom-3 left-3 z-30 pointer-events-auto flex items-center gap-1.5 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-2.5 py-1.5 rounded-full border border-white/80 dark:border-slate-700/80 shadow-md">
          {/* Active Period Badge Indicator */}
          <div className="flex items-center gap-1.5 pr-1.5 border-r border-gray-200 dark:border-slate-700 text-xs font-bold text-[#6D2E46] dark:text-pink-200">
            <span className="text-sm">{activeTheme.icon}</span>
            <span className="hidden xs:inline text-[11px]">
              {isAuto ? `Auto: ${activeTheme.label}` : activeTheme.label}
            </span>
          </div>

          {/* Theme Mode Selector Buttons */}
          <div className="flex items-center gap-1">
            {modesList.map((m) => {
              const Icon = m.icon;
              const isActive = mode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`p-1.2 rounded-full transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#FF9A9A] text-white shadow-2xs scale-105'
                      : 'text-[#8B7368] dark:text-slate-400 hover:text-[#5A4A42] hover:bg-white/60 dark:hover:bg-slate-800'
                  }`}
                  title={`${m.label}${m.periodKey ? ` (${TIME_THEME_DETAILS[m.periodKey].timeRangeLabel})` : ' - Sync with real local clock'}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
