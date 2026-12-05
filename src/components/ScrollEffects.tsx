import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

/**
 * Garis indikator progres scroll tipis & glowing di bagian paling atas viewport.
 * Hanya menganimasikan GPU transform (scaleX).
 */
export const ScrollProgressBar: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[3px] origin-left z-50 bg-gradient-to-r from-[#1D4ED8] via-[#0EA5E9] to-[#10B981] shadow-[0_0_12px_rgba(14,165,233,0.55)] pointer-events-none no-print"
    />
  );
};

/**
 * Kontainer dengan efek Parallax vertikal & kedalaman lembut saat pengguna melakukan scroll.
 * Memakai GPU transform translate3d (zero layout reflow).
 */
interface ParallaxContainerProps {
  children: React.ReactNode;
  offset?: number;
  scaleEffect?: boolean;
  className?: string;
}

export const ParallaxContainer: React.FC<ParallaxContainerProps> = ({
  children,
  offset = 24,
  scaleEffect = false,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const rawY = useTransform(scrollYProgress, [0, 1], [-offset, offset]);
  const y = useSpring(rawY, { stiffness: 190, damping: 28, mass: 0.4 });
  const rawScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.985, 1, 0.99]);
  const scale = useSpring(rawScale, { stiffness: 200, damping: 30 });

  return (
    <div ref={ref} className={className}>
      <motion.div
        style={scaleEffect ? { y, scale } : { y }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};

/**
 * Reveal sinematik & mulus saat elemen masuk viewport ketika scroll.
 */
interface ScrollRevealProps {
  children: React.ReactNode;
  delay?: number;
  yOffset?: number;
  className?: string;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  delay = 0,
  yOffset = 22,
  className = '',
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset, scale: 0.975 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 26,
        mass: 0.75,
        delay: Math.min(delay, 0.24),
      }}
      className={`will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
};

/**
 * Angka animasi count-up yang mulus saat nilai berubah atau muncul pertama kali.
 */
interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  formatter?: (val: number) => string;
  duration?: number;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  formatter,
  duration = 0.75,
}) => {
  const motionVal = useMotionValue(0);
  const [display, setDisplay] = useState<number>(value);
  const prevValueRef = useRef<number>(0);

  useEffect(() => {
    const startVal = prevValueRef.current;
    motionVal.set(startVal);
    const controls = animate(motionVal, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplay(decimals > 0 ? Number(latest.toFixed(decimals)) : Math.round(latest));
      },
    });
    prevValueRef.current = value;
    return () => controls.stop();
  }, [value, decimals, duration, motionVal]);

  if (formatter) {
    return <>{formatter(display)}</>;
  }
  return <>{display.toLocaleString('id-ID')}</>;
};
